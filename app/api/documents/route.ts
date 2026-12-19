import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB (SPEC S5.2)

const ALLOWED_EXTENSIONS = new Set([
  "pdf",
  "jpg",
  "jpeg",
  "png",
  "xls",
  "xlsx",
  "doc",
  "docx",
]);

const ALLOWED_CATEGORIES = new Set([
  "Drawings",
  "BOQ",
  "LOA",
  "Administrative Approval",
  "Technical Sanction",
  "PC-I",
  "IPCs",
  "Progress Reports",
  "Test Reports",
  "Inspection Reports",
  "Other",
]);

function inferFileType(ext: string): "PDF" | "XLSX" | "JPG" {
  if (ext === "xls" || ext === "xlsx") return "XLSX";
  if (ext === "jpg" || ext === "jpeg" || ext === "png") return "JPG";
  return "PDF";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: documents, error } = await supabase
    .from("documents")
    .select("*")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ documents: documents ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const projectId = String(form.get("projectId") ?? "").trim();
  const category = String(form.get("category") ?? "").trim();
  const title = String(form.get("title") ?? "").trim();
  const docNo = String(form.get("docNo") ?? "").trim() || null;
  const revision = String(form.get("revision") ?? "Rev 1").trim() || "Rev 1";
  const remarks = String(form.get("remarks") ?? "").trim() || null;
  const testResultRaw = String(form.get("testResult") ?? "").trim();
  const testResult =
    category === "Test Reports" && (testResultRaw === "Pass" || testResultRaw === "Fail")
      ? testResultRaw
      : null;
  const ipcNumber = category === "IPCs" ? String(form.get("ipcNumber") ?? "").trim() || null : null;
  const ipcAmountRaw = String(form.get("ipcAmount") ?? "").replace(/,/g, "").trim();
  const ipcAmount =
    category === "IPCs" && ipcAmountRaw && !Number.isNaN(Number(ipcAmountRaw))
      ? Number(ipcAmountRaw)
      : null;
  const file = form.get("file");

  if (!projectId || !category || !title) {
    return NextResponse.json(
      { error: "Project, category, and title are required." },
      { status: 400 },
    );
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    return NextResponse.json({ error: "Invalid document category." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Please attach a file to upload." }, { status: 400 });
  }
  if (file.size > MAX_FILE_BYTES) {
    return NextResponse.json({ error: "File exceeds the 25 MB limit." }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return NextResponse.json(
      { error: "Only PDF, JPG, PNG, Excel, and Word files are allowed." },
      { status: 400 },
    );
  }

  // Verify project access & get org_id (enforced by RLS)
  const { data: proj, error: projErr } = await supabase
    .from("projects")
    .select("id, org_id")
    .eq("id", projectId)
    .single();
  if (projErr || !proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  // Check if a document with the same title already exists (revision replacement)
  const { data: existing } = await supabase
    .from("documents")
    .select("id, revision")
    .eq("project_id", projectId)
    .ilike("title", title)
    .order("created_at", { ascending: false })
    .limit(1);

  const isReplacement = Boolean(existing && existing.length > 0);
  const docId = crypto.randomUUID();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const safeCategory = category.replace(/[^a-zA-Z0-9_-]/g, "_");
  const storagePath = `${proj.org_id}/${proj.id}/${safeCategory}/${docId}/${safeName}`;

  const buffer = await file.arrayBuffer();
  const { error: uploadErr } = await supabase.storage
    .from("project-documents")
    .upload(storagePath, buffer, {
      contentType: file.type || "application/octet-stream",
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 400 });
  }

  const pinnedDefault = category === "Drawings" || category === "BOQ";
  const { data: inserted, error: dbErr } = await supabase
    .from("documents")
    .insert({
      id: docId,
      org_id: proj.org_id,
      project_id: proj.id,
      category,
      title,
      doc_no: docNo,
      revision,
      doc_date: new Date().toISOString().slice(0, 10),
      file_url: storagePath,
      file_type: inferFileType(ext),
      pinned: pinnedDefault,
      test_result: testResult,
      ipc_number: ipcNumber,
      ipc_amount: ipcAmount,
      remarks,
      uploaded_by: user.id,
    })
    .select()
    .single();

  if (dbErr || !inserted) {
    // Clean up uploaded object if DB insert failed (e.g. Viewer blocked by RLS)
    await supabase.storage.from("project-documents").remove([storagePath]);
    return NextResponse.json(
      { error: dbErr?.message ?? "Permission denied or could not save document." },
      { status: 403 },
    );
  }

  // Record audit log entry (SPEC S5.2 & S9)
  await supabase.from("audit_log").insert({
    org_id: proj.org_id,
    project_id: proj.id,
    user_id: user.id,
    action: isReplacement ? "document_replaced" : "document_uploaded",
    entity: "document",
    entity_id: inserted.id,
    meta_json: { title, category, revision, fileName: safeName },
  });

  return NextResponse.json({ document: inserted, isReplacement }, { status: 201 });
}
