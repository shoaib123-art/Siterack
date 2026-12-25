import { NextResponse } from "next/server";
import { cleanUpDprText, generateDailyManagerSummary } from "@/lib/ai/dpr-assistant";
import { computeHomeMetrics } from "@/lib/home-metrics";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("users")
    .select("org_id")
    .eq("id", user.id)
    .single();
  if (!profile) {
    return NextResponse.json({ error: "Profile not found" }, { status: 404 });
  }

  const { data: org } = await supabase
    .from("organisations")
    .select("id, ai_enabled")
    .eq("id", profile.org_id)
    .single();

  if (!org?.ai_enabled) {
    return NextResponse.json({
      aiEnabled: false,
      summary: null,
      draftText: null,
      message: "AI features are switched off for your organisation.",
    });
  }

  const body = (await request.json()) as {
    action: "cleanup" | "daily_summary";
    projectId?: string;
    text?: string;
  };

  if (body.action === "cleanup") {
    const result = await cleanUpDprText(body.text ?? "");
    await supabase.from("audit_log").insert({
      org_id: profile.org_id,
      project_id: body.projectId || null,
      user_id: user.id,
      action: "ai_dpr_cleanup",
      entity: "dpr",
      meta_json: { provider: result.provider, numbersPreserved: result.numbersPreserved },
    });
    return NextResponse.json({
      aiEnabled: true,
      provider: result.provider,
      draftText: result.draftText,
      numbersPreserved: result.numbersPreserved,
    });
  }

  // Daily manager summary
  const todayIso = new Date().toISOString().slice(0, 10);
  const [projRes, sitesRes, actsRes, progRes, dprsRes, dprRowsRes, noticesRes] = await Promise.all([
    supabase.from("projects").select("id, name, start_date, end_date").eq("org_id", profile.org_id),
    supabase.from("sites").select("id, project_id").eq("org_id", profile.org_id),
    supabase.from("activities").select("id, project_id, name, section, boq_qty, rate, planned_start, planned_finish, on_hold_reason").eq("org_id", profile.org_id).eq("archived", false),
    supabase.from("progress_entries").select("activity_id, entry_date, qty").eq("org_id", profile.org_id),
    supabase.from("dprs").select("id, checkin_ok").eq("org_id", profile.org_id).eq("date", todayIso).eq("status", "submitted"),
    supabase.from("dpr_activity_rows").select("dpr_id, skilled, unskilled").eq("org_id", profile.org_id),
    supabase.from("notices").select("id").eq("org_id", profile.org_id).neq("status", "Closed"),
  ]);

  const metrics = computeHomeMetrics({
    activities: (actsRes.data ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      section: a.section || "General",
      boqQty: Number(a.boq_qty || 0),
      rate: Number(a.rate || 0),
      plannedStart: a.planned_start || todayIso,
      plannedFinish: a.planned_finish || todayIso,
      onHold: Boolean(a.on_hold_reason),
    })),
    entries: (progRes.data ?? []).map((p) => ({
      activityId: p.activity_id,
      entryDate: p.entry_date,
      qty: Number(p.qty || 0),
    })),
    todayIso,
  });

  const todayDprIds = new Set((dprsRes.data ?? []).map((d) => d.id));
  let totalSkilled = 0;
  let totalUnskilled = 0;
  for (const r of dprRowsRes.data ?? []) {
    if (todayDprIds.has(r.dpr_id)) {
      totalSkilled += Number(r.skilled || 0);
      totalUnskilled += Number(r.unskilled || 0);
    }
  }

  const summaryRes = await generateDailyManagerSummary(
    {
      projectName: projRes.data?.length === 1 ? projRes.data[0].name : `${projRes.data?.length ?? 0} Active Projects`,
      dateIso: todayIso,
      overallPct: metrics.overallPct,
      dprsSubmitted: (dprsRes.data ?? []).length,
      dprsExpected: Math.max(1, (sitesRes.data ?? []).length),
      awayFromSiteCount: (dprsRes.data ?? []).filter((d) => d.checkin_ok === false).length,
      totalSkilled,
      totalUnskilled,
      openNoticesCount: (noticesRes.data ?? []).length,
      criticalActivitiesCount: metrics.delayed,
    },
    true,
  );

  await supabase.from("audit_log").insert({
    org_id: profile.org_id,
    project_id: body.projectId || null,
    user_id: user.id,
    action: "ai_daily_summary",
    entity: "portfolio",
    meta_json: { provider: summaryRes?.provider ?? "none", date: todayIso },
  });

  return NextResponse.json({
    aiEnabled: true,
    provider: summaryRes?.provider ?? null,
    summary: summaryRes?.summary ?? null,
  });
}
