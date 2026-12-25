import { NextResponse } from "next/server";
import { buildTrackingExcel, buildTrackingPdf, type ExportTrackingRow } from "@/lib/exports/tracking-sheet";
import { activityStatus, percentDone, plannedPercent } from "@/lib/status";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");
  const format = (searchParams.get("format") || "xlsx").toLowerCase();

  if (!projectId) {
    return NextResponse.json({ error: "projectId is required" }, { status: 400 });
  }
  if (format !== "xlsx" && format !== "pdf") {
    return NextResponse.json({ error: "format must be xlsx or pdf" }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const [projRes, actRes, progRes] = await Promise.all([
    supabase.from("projects").select("id, name, code").eq("id", projectId).single(),
    supabase
      .from("activities")
      .select("id, sort_order, name, section, unit, boq_qty, rate, planned_start, planned_finish, on_hold_reason")
      .eq("project_id", projectId)
      .eq("archived", false)
      .order("sort_order", { ascending: true }),
    supabase.from("progress_entries").select("activity_id, entry_date, qty").eq("project_id", projectId),
  ]);

  if (projRes.error || !projRes.data) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const doneByAct = new Map<string, number>();
  const todayByAct = new Map<string, number>();
  for (const p of progRes.data ?? []) {
    const qty = Number(p.qty || 0);
    if (p.entry_date === todayIso) {
      todayByAct.set(p.activity_id, (todayByAct.get(p.activity_id) ?? 0) + qty);
    } else {
      doneByAct.set(p.activity_id, (doneByAct.get(p.activity_id) ?? 0) + qty);
    }
  }

  const rows: ExportTrackingRow[] = (actRes.data ?? []).map((a, idx) => {
    const done = Number((doneByAct.get(a.id) ?? 0).toFixed(3));
    const today = Number((todayByAct.get(a.id) ?? 0).toFixed(3));
    const boqQty = Number(a.boq_qty || 0);
    const pct = percentDone(done, today, boqQty);
    const pPct = plannedPercent(a.planned_start ?? todayIso, a.planned_finish ?? todayIso, todayIso);
    const status = activityStatus({
      pct,
      plannedPct: pPct,
      finish: a.planned_finish ?? todayIso,
      todayIso,
      onHold: Boolean(a.on_hold_reason),
    });
    return {
      sno: a.sort_order || idx + 1,
      name: a.name,
      section: a.section || "General",
      unit: a.unit || "cum",
      boqQty,
      done,
      today,
      pct,
      rate: Number(a.rate || 0),
      status,
    };
  });

  const safeName = projRes.data.name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 40);

  if (format === "xlsx") {
    const bytes = buildTrackingExcel({
      projectName: projRes.data.name,
      projectCode: projRes.data.code || undefined,
      exportDate: todayIso,
      rows,
    });
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="SiteTrack-${safeName}-${todayIso}.xlsx"`,
      },
    });
  }

  const pdfBytes = await buildTrackingPdf({
    projectName: projRes.data.name,
    projectCode: projRes.data.code || undefined,
    exportDate: todayIso,
    rows,
  });
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="SiteTrack-${safeName}-${todayIso}.pdf"`,
    },
  });
}
