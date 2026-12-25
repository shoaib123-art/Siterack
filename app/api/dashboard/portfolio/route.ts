import { NextResponse } from "next/server";
import { computeHomeMetrics } from "@/lib/home-metrics";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Status } from "@/lib/status";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const [projRes, sitesRes, actsRes, progRes, dprsRes, dprRowsRes, noticesRes, usersRes] =
    await Promise.all([
      supabase.from("projects").select("id, name, code, start_date, end_date").order("created_at", { ascending: false }),
      supabase.from("sites").select("id, project_id, name, district, lat, lng"),
      supabase.from("activities").select("id, project_id, name, section, boq_qty, rate, planned_start, planned_finish, on_hold_reason").eq("archived", false),
      supabase.from("progress_entries").select("project_id, activity_id, entry_date, qty"),
      supabase.from("dprs").select("id, project_id, site_id, date, report_no, site_status, status, checkin_ok, pdf_url, submitted_by").order("date", { ascending: false }).limit(100),
      supabase.from("dpr_activity_rows").select("dpr_id, skilled, unskilled"),
      supabase.from("notices").select("id, project_id, status").neq("status", "Closed"),
      supabase.from("users").select("id, name, email"),
    ]);

  const projects = projRes.data ?? [];
  const sites = sitesRes.data ?? [];
  const acts = actsRes.data ?? [];
  const progs = progRes.data ?? [];
  const dprs = dprsRes.data ?? [];
  const dprRows = dprRowsRes.data ?? [];
  const notices = noticesRes.data ?? [];
  const userMap = new Map((usersRes.data ?? []).map((u) => [u.id, u.name || u.email]));
  const siteMap = new Map(sites.map((s) => [s.id, s]));
  const projMap = new Map(projects.map((p) => [p.id, p]));

  const labourByDpr = new Map<string, { skilled: number; unskilled: number }>();
  for (const r of dprRows) {
    const cur = labourByDpr.get(r.dpr_id) ?? { skilled: 0, unskilled: 0 };
    cur.skilled += Number(r.skilled || 0);
    cur.unskilled += Number(r.unskilled || 0);
    labourByDpr.set(r.dpr_id, cur);
  }

  const portfolioProjects = projects.map((p, idx) => {
    const pSites = sites.filter((s) => s.project_id === p.id);
    const pActs = acts.filter((a) => a.project_id === p.id);
    const pProgs = progs.filter((pr) => pr.project_id === p.id);
    const pDprs = dprs.filter((d) => d.project_id === p.id && d.status === "submitted");
    const pNotices = notices.filter((n) => n.project_id === p.id);

    const metrics = computeHomeMetrics({
      activities: pActs.map((a) => ({
        id: a.id,
        name: a.name,
        section: a.section || "General",
        boqQty: Number(a.boq_qty || 0),
        rate: Number(a.rate || 0),
        plannedStart: a.planned_start || todayIso,
        plannedFinish: a.planned_finish || todayIso,
        onHold: Boolean(a.on_hold_reason),
      })),
      entries: pProgs.map((pr) => ({
        activityId: pr.activity_id,
        entryDate: pr.entry_date,
        qty: Number(pr.qty || 0),
      })),
      projectStart: p.start_date,
      projectEnd: p.end_date,
      todayIso,
    });

    let status: Status = "in_progress";
    if (pActs.length === 0) status = "not_started";
    else if (metrics.overallPct >= 100) status = "completed";
    else if (metrics.statusCounts.critical > 0) status = "critical";
    else if (metrics.statusCounts.delayed > 0) status = "delayed";

    const dprsToday = pDprs.filter((d) => d.date === todayIso).length;

    return {
      id: p.id,
      name: p.name,
      code: p.code || `PRJ-${idx + 1}`,
      district: pSites[0]?.district || "Main",
      sitesCount: Math.max(1, pSites.length),
      progressPct: metrics.overallPct,
      status,
      lastDpr: pDprs[0]?.date ?? "None yet",
      dprsToday,
      dprsExpected: Math.max(1, pSites.length),
      openNotices: pNotices.length,
      mapX: 20 + ((idx * 23) % 60),
      mapY: 28 + ((idx * 19) % 44),
    };
  });

  const dprReports = dprs
    .filter((d) => d.status === "submitted")
    .map((d) => {
      const site = d.site_id ? siteMap.get(d.site_id) : sites.find((s) => s.project_id === d.project_id);
      const proj = projMap.get(d.project_id);
      const labour = labourByDpr.get(d.id) ?? { skilled: 0, unskilled: 0 };
      return {
        id: d.id,
        reportNo: d.report_no,
        date: d.date,
        site: site?.name ?? "Main Site",
        district: site?.district ?? "Main",
        project: proj?.name ?? "Project",
        author: (d.submitted_by && userMap.get(d.submitted_by)) || "Consultant",
        checkin: d.checkin_ok === false ? ("Away from site" as const) : ("Inside geofence" as const),
        siteStatus: d.site_status as "Working" | "Partly working" | "Stopped",
        skilled: labour.skilled,
        unskilled: labour.unskilled,
        hasPdf: Boolean(d.pdf_url),
      };
    });

  const submittedTodaySiteIds = new Set(
    dprs.filter((d) => d.status === "submitted" && d.date === todayIso).map((d) => d.site_id || d.project_id),
  );
  const missingDprSites = sites
    .filter((s) => !submittedTodaySiteIds.has(s.id) && !submittedTodaySiteIds.has(s.project_id))
    .map((s) => {
      const proj = projMap.get(s.project_id);
      const last = dprs.find((d) => d.status === "submitted" && (d.site_id === s.id || d.project_id === s.project_id));
      return {
        id: s.id,
        site: s.district ? `${s.name} · ${s.district}` : s.name,
        project: proj?.name ?? "Project",
        inspector: "Assigned Consultant",
        lastDpr: last?.date ?? "None yet",
      };
    });

  return NextResponse.json({
    portfolioProjects,
    dprReports,
    missingDprSites,
  });
}
