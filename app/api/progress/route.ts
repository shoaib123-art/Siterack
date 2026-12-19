import { NextResponse } from "next/server";
import { activityStatus, percentDone, plannedPercent } from "@/lib/status";
import { createServerSupabaseClient } from "@/lib/supabase/server";

type EntryInput = {
  activityId: string;
  qty: number;
  overrunReason?: string;
  dprId?: string;
};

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
    entryDate?: string;
    entries?: EntryInput[];
  };

  if (!body.projectId || !Array.isArray(body.entries) || body.entries.length === 0) {
    return NextResponse.json({ error: "projectId and entries are required." }, { status: 400 });
  }

  const entryDate = body.entryDate || new Date().toISOString().slice(0, 10);

  const { data: proj } = await supabase
    .from("projects")
    .select("id, org_id")
    .eq("id", body.projectId)
    .single();
  if (!proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  const results: { activityId: string; pct: number; status: string }[] = [];

  for (const item of body.entries) {
    if (!item.qty || item.qty <= 0) continue;

    const { data: act } = await supabase
      .from("activities")
      .select("id, name, boq_qty, planned_start, planned_finish, on_hold_reason")
      .eq("id", item.activityId)
      .eq("project_id", proj.id)
      .single();
    if (!act) continue;

    const { data: prevRows } = await supabase
      .from("progress_entries")
      .select("qty")
      .eq("activity_id", act.id);

    const prevDone = (prevRows ?? []).reduce((s, r) => s + Number(r.qty || 0), 0);
    const newTotal = prevDone + Number(item.qty);

    if (newTotal > Number(act.boq_qty) && !item.overrunReason?.trim()) {
      return NextResponse.json(
        { error: `A reason is required before exceeding BOQ quantity on "${act.name}".` },
        { status: 400 },
      );
    }

    const pct = Number(percentDone(prevDone, Number(item.qty), Number(act.boq_qty)).toFixed(2));
    const plannedPct = plannedPercent(
      act.planned_start ?? entryDate,
      act.planned_finish ?? entryDate,
      entryDate,
    );
    const nextStatus = activityStatus({
      pct,
      plannedPct,
      finish: act.planned_finish ?? entryDate,
      todayIso: entryDate,
      onHold: Boolean(act.on_hold_reason),
    });

    const { error: insErr } = await supabase.from("progress_entries").insert({
      org_id: proj.org_id,
      project_id: proj.id,
      activity_id: act.id,
      entry_date: entryDate,
      qty: Number(item.qty),
      percent: pct,
      overrun_reason: item.overrunReason?.trim() || null,
      dpr_id: item.dprId || null,
      entered_by: user.id,
    });

    if (insErr) {
      return NextResponse.json({ error: insErr.message }, { status: 403 });
    }

    await supabase.from("activities").update({ status: nextStatus }).eq("id", act.id);
    results.push({ activityId: act.id, pct, status: nextStatus });
  }

  await supabase.from("audit_log").insert({
    org_id: proj.org_id,
    project_id: proj.id,
    user_id: user.id,
    action: "progress_saved",
    entity: "progress_entries",
    entity_id: proj.id,
    meta_json: { count: results.length, entryDate },
  });

  return NextResponse.json({ saved: results.length, results }, { status: 201 });
}
