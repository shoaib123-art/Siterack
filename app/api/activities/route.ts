import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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

  const [actRes, progRes, boqRes] = await Promise.all([
    supabase
      .from("activities")
      .select("*")
      .eq("project_id", projectId)
      .eq("archived", false)
      .order("sort_order", { ascending: true }),
    supabase
      .from("progress_entries")
      .select("activity_id, qty")
      .eq("project_id", projectId),
    supabase
      .from("boq_items")
      .select("id, item_no, description, unit, qty, rate, amount, activity_id")
      .eq("project_id", projectId),
  ]);

  if (actRes.error) {
    return NextResponse.json({ error: actRes.error.message }, { status: 400 });
  }

  // Sum cumulative executed qty per activity from progress_entries
  const doneByActivity = new Map<string, number>();
  for (const p of progRes.data ?? []) {
    doneByActivity.set(
      p.activity_id,
      Number(((doneByActivity.get(p.activity_id) ?? 0) + Number(p.qty || 0)).toFixed(3)),
    );
  }

  // Group linked BOQ lines & count unassigned BOQ lines (SPEC S5.3 warning)
  const boqByActivity = new Map<string, typeof boqRes.data>();
  let unassignedBoqCount = 0;
  for (const b of boqRes.data ?? []) {
    if (!b.activity_id) {
      unassignedBoqCount++;
    } else {
      const list = boqByActivity.get(b.activity_id) ?? [];
      list.push(b);
      boqByActivity.set(b.activity_id, list);
    }
  }

  const activities = (actRes.data ?? []).map((a) => ({
    ...a,
    done: doneByActivity.get(a.id) ?? 0,
    boqLines: boqByActivity.get(a.id) ?? [],
  }));

  return NextResponse.json({ activities, unassignedBoqCount });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    projectId?: string;
    name?: string;
    section?: string;
    unit?: string;
    boqQty?: number;
    rate?: number;
    isExtra?: boolean;
  };

  if (!body.projectId || !body.name?.trim() || !body.boqQty || body.boqQty <= 0) {
    return NextResponse.json(
      { error: "projectId, activity name, and positive BOQ qty are required." },
      { status: 400 },
    );
  }

  const { data: proj } = await supabase
    .from("projects")
    .select("id, org_id, start_date, end_date")
    .eq("id", body.projectId)
    .single();
  if (!proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  const { count } = await supabase
    .from("activities")
    .select("id", { count: "exact", head: true })
    .eq("project_id", proj.id);

  const { data: created, error } = await supabase
    .from("activities")
    .insert({
      org_id: proj.org_id,
      project_id: proj.id,
      sort_order: (count ?? 0) + 1,
      name: body.name.trim(),
      section: body.section?.trim() || "General",
      unit: body.unit?.trim() || "cum",
      boq_qty: Number(body.boqQty),
      rate: Number(body.rate ?? 0),
      planned_start: proj.start_date ?? new Date().toISOString().slice(0, 10),
      planned_finish: proj.end_date ?? "2027-03-30",
      status: "not_started",
      is_extra: Boolean(body.isExtra),
    })
    .select()
    .single();

  if (error || !created) {
    return NextResponse.json({ error: error?.message ?? "Could not add activity." }, { status: 403 });
  }

  await supabase.from("audit_log").insert({
    org_id: proj.org_id,
    project_id: proj.id,
    user_id: user.id,
    action: "activity_added",
    entity: "activity",
    entity_id: created.id,
    meta_json: { name: created.name, isExtra: created.is_extra },
  });

  return NextResponse.json({ activity: created }, { status: 201 });
}
