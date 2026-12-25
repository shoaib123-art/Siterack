import { NextResponse } from "next/server";
import { computeMilestoneStatus } from "@/lib/milestones";
import { buildProjectNotifications } from "@/lib/notifications";
import { activityStatus, percentDone, plannedPercent } from "@/lib/status";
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

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentHourMinutes = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const [projRes, actRes, progRes, msRes, dprRes] = await Promise.all([
    supabase.from("projects").select("id, org_id, dpr_deadline_time").eq("id", projectId).single(),
    supabase
      .from("activities")
      .select("id, name, boq_qty, planned_start, planned_finish, on_hold_reason")
      .eq("project_id", projectId)
      .eq("archived", false),
    supabase.from("progress_entries").select("activity_id, qty").eq("project_id", projectId),
    supabase.from("milestones").select("id, title, due_date, linked_activity_ids").eq("project_id", projectId),
    supabase
      .from("dprs")
      .select("id, status")
      .eq("project_id", projectId)
      .eq("date", todayIso)
      .eq("status", "submitted")
      .limit(1),
  ]);

  if (projRes.error || !projRes.data) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const doneByAct = new Map<string, number>();
  for (const p of progRes.data ?? []) {
    doneByAct.set(p.activity_id, (doneByAct.get(p.activity_id) ?? 0) + Number(p.qty || 0));
  }

  const pctByAct = new Map<string, number>();
  const evaluatedActivities = (actRes.data ?? []).map((a) => {
    const done = doneByAct.get(a.id) ?? 0;
    const pct = percentDone(done, 0, Number(a.boq_qty || 0));
    pctByAct.set(a.id, pct);
    const pPct = plannedPercent(a.planned_start ?? todayIso, a.planned_finish ?? todayIso, todayIso);
    const status = activityStatus({
      pct,
      plannedPct: pPct,
      finish: a.planned_finish ?? todayIso,
      todayIso,
      onHold: Boolean(a.on_hold_reason),
    });
    return { id: a.id, name: a.name, status, pct };
  });

  const evaluatedMilestones = (msRes.data ?? []).map((m) => {
    const linkedIds = Array.isArray(m.linked_activity_ids) ? (m.linked_activity_ids as string[]) : [];
    const linkedPcts = linkedIds.map((id) => pctByAct.get(id) ?? 0);
    const calc = computeMilestoneStatus({
      dueDate: m.due_date,
      linkedActivityPcts: linkedPcts,
      todayIso,
    });
    return {
      id: m.id,
      title: m.title,
      dueDate: m.due_date,
      overdue: calc.overdue,
      pct: calc.pct,
    };
  });

  const notifications = buildProjectNotifications({
    todayIso,
    currentHourMinutes,
    dprDeadlineTime: projRes.data.dpr_deadline_time || "17:00",
    hasSubmittedDprToday: (dprRes.data ?? []).length > 0,
    milestones: evaluatedMilestones,
    activities: evaluatedActivities,
  });

  return NextResponse.json({ notifications });
}
