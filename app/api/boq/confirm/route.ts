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

/** Derives a short site-friendly activity name from a long BOQ item description (SPEC S5.3). */
function toSiteFriendlyName(description: string, itemNo: string): string {
  const cleaned = description
    .replace(/^(providing\s+and\s+laying|providing\s+and\s+fixing|supply\s+and\s+fixing|supply\s+suitable|applying|erection\s+and\s+removal\s+of)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const base = cleaned || `BOQ Item ${itemNo}`;
  const firstClause = base.split(/[.,;]/)[0]?.trim() || base;
  const shortened = firstClause.length > 52 ? `${firstClause.slice(0, 49).trim()}…` : firstClause;
  return shortened.charAt(0).toUpperCase() + shortened.slice(1);
}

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
    .select("id, org_id, start_date, end_date")
    .eq("id", body.projectId)
    .single();

  if (projErr || !proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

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

  // B6: Automatically create tracking sheet activities from the confirmed BOQ (SPEC S5.3)
  const todayIso = new Date().toISOString().slice(0, 10);
  const plannedStart = proj.start_date ?? todayIso;
  const plannedFinish = proj.end_date ?? "2027-03-30";

  const { count: existingActCount } = await supabase
    .from("activities")
    .select("id", { count: "exact", head: true })
    .eq("project_id", proj.id);

  const startOrder = (existingActCount ?? 0) + 1;
  const activitiesToInsert = body.rows.map((r, idx) => {
    const id = crypto.randomUUID();
    const amt = Number(r.amount || 0);
    const weight = grandTotal > 0 ? Number((amt / grandTotal).toFixed(6)) : 0;
    return {
      id,
      org_id: proj.org_id,
      project_id: proj.id,
      sort_order: startOrder + idx,
      name: toSiteFriendlyName(r.description, r.itemNo),
      section: r.section || "General",
      unit: r.unit || "nos",
      boq_qty: Number(r.qty || 0),
      rate: Number(r.rate || 0),
      weight,
      planned_start: plannedStart,
      planned_finish: plannedFinish,
      status: "not_started",
      is_extra: false,
      archived: false,
    };
  });

  const { error: actErr } = await supabase.from("activities").insert(activitiesToInsert);
  if (actErr) {
    return NextResponse.json({ error: actErr.message }, { status: 400 });
  }

  // Link every BOQ item directly to its generated tracking sheet activity
  const itemPayload = body.rows.map((r, idx) => ({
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
    activity_id: activitiesToInsert[idx].id,
  }));

  const { error: itemsErr } = await supabase.from("boq_items").insert(itemPayload);
  if (itemsErr) {
    return NextResponse.json({ error: itemsErr.message }, { status: 400 });
  }

  await supabase.from("audit_log").insert({
    org_id: proj.org_id,
    project_id: proj.id,
    user_id: user.id,
    action: "boq_confirmed_tracking_created",
    entity: "boq_revision",
    entity_id: rev.id,
    meta_json: {
      revision: nextRevision,
      rows: body.rows.length,
      activitiesCreated: activitiesToInsert.length,
      grandTotal,
    },
  });

  return NextResponse.json(
    {
      revision: rev,
      itemCount: body.rows.length,
      activitiesCreated: activitiesToInsert.length,
      grandTotal,
    },
    { status: 201 },
  );
}
