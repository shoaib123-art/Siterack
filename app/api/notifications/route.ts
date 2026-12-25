import { NextResponse } from "next/server";
import { computeMilestoneStatus } from "@/lib/milestones";
import { buildProjectNotifications, type NotificationPrefs } from "@/lib/notifications";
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
  const yesterdayIso = new Date(now.getTime() - 86_400_000).toISOString();
  const currentHourMinutes = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

  const [projRes, actRes, progRes, msRes, dprRes, noticesRes, docsRes, userRes] = await Promise.all([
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
      .select("id, report_no, status, checkin_ok")
      .eq("project_id", projectId)
      .eq("date", todayIso)
      .eq("status", "submitted"),
    supabase
      .from("notices")
      .select("id, reference, text, deadline")
      .eq("project_id", projectId)
      .neq("status", "Closed")
      .limit(5),
    supabase
      .from("documents")
      .select("id, title, revision, category")
      .eq("project_id", projectId)
      .gte("created_at", yesterdayIso)
      .order("created_at", { ascending: false })
      .limit(3),
    supabase.from("users").select("notification_prefs").eq("id", user.id).maybeSingle(),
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

  const submittedToday = (dprRes.data ?? []).map((d) => ({
    id: d.id,
    reportNo: d.report_no,
    awayFromSite: d.checkin_ok === false,
  }));

  const deadlineStr = String(projRes.data.dpr_deadline_time || "17:00").slice(0, 5);

  const notifications = buildProjectNotifications({
    todayIso,
    currentHourMinutes,
    dprDeadlineTime: deadlineStr,
    hasSubmittedDprToday: submittedToday.length > 0,
    submittedDprsToday: submittedToday,
    milestones: evaluatedMilestones,
    activities: evaluatedActivities,
    openNotices: (noticesRes.data ?? []).map((n) => ({
      id: n.id,
      reference: n.reference || "Notice",
      text: n.text,
      deadline: n.deadline,
    })),
    recentDocs: (docsRes.data ?? []).map((d) => ({
      id: d.id,
      title: d.title,
      revision: d.revision || "Rev 1",
      category: d.category,
    })),
    prefs: (userRes.data?.notification_prefs as Partial<NotificationPrefs> | undefined) ?? undefined,
  });

  return NextResponse.json({ notifications });
}
