import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const SIGNED_URL_EXPIRY_SECONDS = 900; // 15 minutes (SPEC S9 private expiring links)

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: doc, error } = await supabase
    .from("documents")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  let signedUrl: string | null = null;
  if (doc.file_url && !doc.file_url.startsWith("seed/")) {
    const isDprPdf = doc.file_url.startsWith("dpr-pdfs:");
    const bucket = isDprPdf ? "dpr-pdfs" : "project-documents";
    const objectPath = isDprPdf ? doc.file_url.slice("dpr-pdfs:".length) : doc.file_url;
    const { data: signed } = await supabase.storage
      .from(bucket)
      .createSignedUrl(objectPath, SIGNED_URL_EXPIRY_SECONDS);
    signedUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({ document: doc, signedUrl });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { pinned?: boolean };
  const { data: updated, error } = await supabase
    .from("documents")
    .update({ pinned: Boolean(body.pinned) })
    .eq("id", id)
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Could not update document" }, { status: 403 });
  }

  return NextResponse.json({ document: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Fetch document metadata first (RLS ensures user belongs to project)
  const { data: doc } = await supabase
    .from("documents")
    .select("id, org_id, project_id, title, file_url")
    .eq("id", id)
    .single();

  if (!doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  // Check role explicitly AND rely on RLS `docs_delete_admin_only`
  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();

  const { data: membership } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", doc.project_id)
    .eq("user_id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin" || membership?.role === "admin";
  if (!isAdmin) {
    return NextResponse.json(
      { error: "Only Admins can delete documents." },
      { status: 403 },
    );
  }

  const { data: deletedRows, error: delErr } = await supabase
    .from("documents")
    .delete()
    .eq("id", id)
    .select("id");

  if (delErr || !deletedRows || deletedRows.length === 0) {
    return NextResponse.json(
      { error: delErr?.message ?? "Only Admins can delete documents." },
      { status: 403 },
    );
  }

  if (doc.file_url && !doc.file_url.startsWith("seed/")) {
    const isDprPdf = doc.file_url.startsWith("dpr-pdfs:");
    const bucket = isDprPdf ? "dpr-pdfs" : "project-documents";
    const objectPath = isDprPdf ? doc.file_url.slice("dpr-pdfs:".length) : doc.file_url;
    await supabase.storage.from(bucket).remove([objectPath]);
  }

  await supabase.from("audit_log").insert({
    org_id: doc.org_id,
    project_id: doc.project_id,
    user_id: user.id,
    action: "document_deleted",
    entity: "document",
    entity_id: doc.id,
    meta_json: { title: doc.title },
  });

  return NextResponse.json({ deleted: true });
}
