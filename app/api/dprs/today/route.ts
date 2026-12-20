import { NextResponse } from "next/server";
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

  const todayIso = new Date().toISOString().slice(0, 10);

  const [projRes, siteRes, actRes, progRes, dprsRes, noticesRes] = await Promise.all([
    supabase.from("projects").select("id, org_id, name, scope").eq("id", projectId).single(),
    supabase.from("sites").select("*").eq("project_id", projectId).order("created_at").limit(1),
    supabase
      .from("activities")
      .select("id, sort_order, name, section, unit, boq_qty, rate, planned_start, planned_finish, status")
      .eq("project_id", projectId)
      .eq("archived", false)
      .order("sort_order", { ascending: true }),
    supabase.from("progress_entries").select("activity_id, qty").eq("project_id", projectId),
    supabase
      .from("dprs")
      .select("*")
      .eq("project_id", projectId)
      .order("date", { ascending: false })
      .limit(5),
    supabase
      .from("notices")
      .select("*")
      .eq("project_id", projectId)
      .neq("status", "Closed")
      .order("created_at", { ascending: false }),
  ]);

  if (projRes.error || !projRes.data) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const doneByAct = new Map<string, number>();
  for (const p of progRes.data ?? []) {
    doneByAct.set(p.activity_id, Number(((doneByAct.get(p.activity_id) ?? 0) + Number(p.qty || 0)).toFixed(3)));
  }

  const activities = (actRes.data ?? []).map((a) => ({
    ...a,
    done: doneByAct.get(a.id) ?? 0,
  }));

  const recentDprs = dprsRes.data ?? [];
  const todayDpr = recentDprs.find((d) => d.date === todayIso) ?? null;
  const previousDpr = recentDprs.find((d) => d.date !== todayIso) ?? null;

  const { count: totalDprCount } = await supabase
    .from("dprs")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  const nextReportNo =
    todayDpr?.report_no ?? `DPR-${String((totalDprCount ?? 0) + 1).padStart(3, "0")}`;

  let activityRows: unknown[] = [];
  let photos: unknown[] = [];
  let issues: unknown[] = [];
  let yesterdayRows: unknown[] = [];

  if (todayDpr) {
    const [rRes, phRes, issRes] = await Promise.all([
      supabase.from("dpr_activity_rows").select("*").eq("dpr_id", todayDpr.id),
      supabase.from("photos").select("*").eq("dpr_id", todayDpr.id).order("taken_at", { ascending: true }),
      supabase.from("issues").select("*").eq("dpr_id", todayDpr.id).order("created_at", { ascending: true }),
    ]);
    activityRows = rRes.data ?? [];
    photos = phRes.data ?? [];
    issues = issRes.data ?? [];
  }

  if (previousDpr) {
    const { data: prevRows } = await supabase
      .from("dpr_activity_rows")
      .select("*")
      .eq("dpr_id", previousDpr.id);
    yesterdayRows = prevRows ?? [];
  }

  return NextResponse.json({
    project: projRes.data,
    site: siteRes.data?.[0] ?? null,
    todayIso,
    reportNo: nextReportNo,
    dpr: todayDpr,
    activities,
    activityRows,
    yesterdayRows,
    photos,
    issues,
    notices: noticesRes.data ?? [],
  });
}

type SaveDprBody = {
  id?: string;
  projectId: string;
  siteId?: string | null;
  date?: string;
  reportNo: string;
  weather?: string;
  siteStatus: "Working" | "Partly working" | "Stopped";
  stoppedReason?: string;
  tomorrowPlan?: string;
  status: "draft" | "submitted";
  checkinTime?: string;
  checkinLat?: number | null;
  checkinLng?: number | null;
  checkinOk?: boolean | null;
  awayReason?: string | null;
  locationFlag?: string | null;
  rows: {
    activityId: string;
    skilled: number;
    unskilled: number;
    materials: { name: string; status: "available" | "low" }[];
    equipment: { name: string; status: "working" | "breakdown" }[];
  }[];
  quantities: { activityId: string; qty: number }[];
  issues: { type: string; description: string; owner: string }[];
  notices: { id?: string; text: string; reference: string; deadline?: string; status: "New" | "Repeated" | "Closed" }[];
};

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as SaveDprBody;
  if (!body.projectId || !body.reportNo) {
    return NextResponse.json({ error: "projectId and reportNo are required." }, { status: 400 });
  }

  const { data: proj } = await supabase
    .from("projects")
    .select("id, org_id")
    .eq("id", body.projectId)
    .single();
  if (!proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  const dprDate = body.date || new Date().toISOString().slice(0, 10);
  const dprId = body.id || crypto.randomUUID();

  // Check if DPR is already submitted & locked
  if (body.id) {
    const { data: existing } = await supabase
      .from("dprs")
      .select("status")
      .eq("id", body.id)
      .maybeSingle();
    if (existing?.status === "submitted") {
      return NextResponse.json(
        { error: "This DPR is submitted and locked. Ask an Admin to reopen it first." },
        { status: 403 },
      );
    }
  }

  const { data: dpr, error: dprErr } = await supabase
    .from("dprs")
    .upsert(
      {
        id: dprId,
        org_id: proj.org_id,
        project_id: proj.id,
        site_id: body.siteId || null,
        date: dprDate,
        report_no: body.reportNo,
        weather: body.weather || "Sunny",
        site_status: body.siteStatus || "Working",
        stopped_reason: body.siteStatus === "Stopped" ? body.stoppedReason || null : null,
        tomorrow_plan: body.tomorrowPlan || "",
        status: body.status === "submitted" ? "submitted" : "draft",
        checkin_time: body.checkinTime || new Date().toISOString(),
        checkin_lat: body.checkinLat ?? null,
        checkin_lng: body.checkinLng ?? null,
        checkin_ok: body.checkinOk ?? true,
        away_reason: body.awayReason ?? null,
        location_flag: body.locationFlag ?? null,
        submitted_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    )
    .select()
    .single();

  if (dprErr || !dpr) {
    return NextResponse.json({ error: dprErr?.message ?? "Could not save DPR." }, { status: 403 });
  }

  // Replace activity rows for this DPR
  await supabase.from("dpr_activity_rows").delete().eq("dpr_id", dpr.id);
  if (Array.isArray(body.rows) && body.rows.length > 0) {
    await supabase.from("dpr_activity_rows").insert(
      body.rows.map((r) => ({
        org_id: proj.org_id,
        project_id: proj.id,
        dpr_id: dpr.id,
        activity_id: r.activityId,
        skilled: Math.max(0, Math.floor(Number(r.skilled || 0))),
        unskilled: Math.max(0, Math.floor(Number(r.unskilled || 0))),
        materials_json: r.materials ?? [],
        equipment_json: r.equipment ?? [],
      })),
    );
  }

  // Replace issues for this DPR
  await supabase.from("issues").delete().eq("dpr_id", dpr.id);
  if (Array.isArray(body.issues) && body.issues.length > 0) {
    await supabase.from("issues").insert(
      body.issues.map((iss) => ({
        org_id: proj.org_id,
        project_id: proj.id,
        dpr_id: dpr.id,
        type: iss.type,
        description: iss.description,
        owner: iss.owner || "Contractor",
      })),
    );
  }

  // Sync notices (open notices carry over until Closed)
  for (const n of body.notices ?? []) {
    const isUuid = n.id && /^[0-9a-f-]{36}$/i.test(n.id);
    if (isUuid) {
      await supabase
        .from("notices")
        .update({ text: n.text, reference: n.reference, status: n.status })
        .eq("id", n.id);
    } else if (n.text.trim()) {
      await supabase.from("notices").insert({
        org_id: proj.org_id,
        project_id: proj.id,
        text: n.text.trim(),
        reference: n.reference || null,
        status: n.status || "New",
      });
    }
  }

  // On submit: write entered quantities into progress_entries & update tracking sheet status!
  if (body.status === "submitted" && Array.isArray(body.quantities)) {
    for (const q of body.quantities) {
      if (!q.qty || q.qty <= 0) continue;
      const { data: act } = await supabase
        .from("activities")
        .select("id, boq_qty, planned_start, planned_finish, on_hold_reason")
        .eq("id", q.activityId)
        .single();
      if (!act) continue;

      const { data: prev } = await supabase
        .from("progress_entries")
        .select("qty")
        .eq("activity_id", act.id);
      const prevDone = (prev ?? []).reduce((s, r) => s + Number(r.qty || 0), 0);
      const pct = Number(percentDone(prevDone, Number(q.qty), Number(act.boq_qty)).toFixed(2));
      const plannedPct = plannedPercent(
        act.planned_start ?? dprDate,
        act.planned_finish ?? dprDate,
        dprDate,
      );
      const nextStatus = activityStatus({
        pct,
        plannedPct,
        finish: act.planned_finish ?? dprDate,
        todayIso: dprDate,
        onHold: Boolean(act.on_hold_reason),
      });

      await supabase.from("progress_entries").insert({
        org_id: proj.org_id,
        project_id: proj.id,
        activity_id: act.id,
        entry_date: dprDate,
        qty: Number(q.qty),
        percent: pct,
        dpr_id: dpr.id,
        entered_by: user.id,
      });

      await supabase.from("activities").update({ status: nextStatus }).eq("id", act.id);
    }

    await supabase.from("audit_log").insert({
      org_id: proj.org_id,
      project_id: proj.id,
      user_id: user.id,
      action: "dpr_submitted",
      entity: "dpr",
      entity_id: dpr.id,
      meta_json: { reportNo: dpr.report_no, date: dprDate },
    });
  }

  return NextResponse.json({ dpr }, { status: 201 });
}
