import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type ConfirmRow = {
  section: string;
  itemNo: string;
  description: string;
  originalUnit?: string;
  unit: string;
  qty: number;
  rate: number;
  amount: number;
};

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized — sign in to save BOQ revision." }, { status: 401 });
  }

  const body = (await request.json()) as {
    projectId?: string;
    fileName?: string;
    sourceTotal?: number | null;
    rows?: ConfirmRow[];
  };

  if (!body.projectId || !Array.isArray(body.rows) || body.rows.length === 0) {
    return NextResponse.json({ error: "projectId and at least one BOQ row are required." }, { status: 400 });
  }

  const { data: proj, error: projErr } = await supabase
    .from("projects")
    .select("id, org_id")
    .eq("id", body.projectId)
    .single();

  if (projErr || !proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  // Determine next revision number (Rev 1, Rev 2, ...)
  const { count: existingCount } = await supabase
    .from("boq_revisions")
    .select("id", { count: "exact", head: true })
    .eq("project_id", proj.id);

  const nextRevision = `Rev ${(existingCount ?? 0) + 1}`;
  const grandTotal = Number(body.rows.reduce((s, r) => s + Number(r.amount || 0), 0).toFixed(2));

  const { data: rev, error: revErr } = await supabase
    .from("boq_revisions")
    .insert({
      org_id: proj.org_id,
      project_id: proj.id,
      file_url: body.fileName || "uploaded-boq.xlsx",
      revision: nextRevision,
      status: "confirmed",
      source_total: body.sourceTotal ?? grandTotal,
      created_by: user.id,
    })
    .select()
    .single();

  if (revErr || !rev) {
    return NextResponse.json(
      { error: revErr?.message ?? "Permission denied or could not save BOQ revision." },
      { status: 403 },
    );
  }

  const itemPayload = body.rows.map((r) => ({
    org_id: proj.org_id,
    project_id: proj.id,
    revision_id: rev.id,
    section: r.section || "General",
    item_no: String(r.itemNo || ""),
    description: r.description,
    original_unit: r.originalUnit || r.unit,
    unit: r.unit || "nos",
    qty: Number(r.qty || 0),
    rate: Number(r.rate || 0),
    amount: Number(r.amount || 0),
  }));

  const { error: itemsErr } = await supabase.from("boq_items").insert(itemPayload);
  if (itemsErr) {
    return NextResponse.json({ error: itemsErr.message }, { status: 400 });
  }

  await supabase.from("audit_log").insert({
    org_id: proj.org_id,
    project_id: proj.id,
    user_id: user.id,
    action: "boq_confirmed",
    entity: "boq_revision",
    entity_id: rev.id,
    meta_json: { revision: nextRevision, rows: body.rows.length, grandTotal },
  });

  return NextResponse.json({ revision: rev, itemCount: body.rows.length, grandTotal }, { status: 201 });
}
