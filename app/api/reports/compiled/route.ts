import { NextResponse } from "next/server";
import {
  buildCompiledReportExcel,
  buildCompiledReportPdf,
  buildDocumentRegisterExcel,
} from "@/lib/exports/compiled-report";
import { computeHomeMetrics } from "@/lib/home-metrics";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const projectId = searchParams.get("projectId");
  const period = (searchParams.get("period") || "weekly").toLowerCase();
  const format = (searchParams.get("format") || "pdf").toLowerCase();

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

  const { data: proj } = await supabase
    .from("projects")
    .select("id, org_id, name, code, start_date, end_date")
    .eq("id", projectId)
    .single();
  if (!proj) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const safeName = proj.name.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 36);

  // Document register export
  if (period === "register") {
    const { data: docs } = await supabase
      .from("documents")
      .select("category, title, doc_no, revision, doc_date, file_type, remarks")
      .eq("project_id", projectId)
      .order("category", { ascending: true });

    const bytes = buildDocumentRegisterExcel(
      proj.name,
      (docs ?? []).map((d) => ({
        category: d.category,
        title: d.title,
        docNo: d.doc_no || "-",
        revision: d.revision || "Rev 1",
        docDate: d.doc_date || "-",
        fileType: d.file_type || "PDF",
        remarks: d.remarks || "",
      })),
    );
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="Document-Register-${safeName}-${todayIso}.xlsx"`,
      },
    });
  }

  const lookbackDays = period === "monthly" ? 30 : 7;
  const fromDateObj = new Date(`${todayIso}T00:00:00Z`);
  fromDateObj.setUTCDate(fromDateObj.getUTCDate() - lookbackDays);
  const fromDate = fromDateObj.toISOString().slice(0, 10);

  const [orgRes, sitesRes, actsRes, progRes, dprsRes, dprRowsRes, noticesRes] = await Promise.all([
    supabase.from("organisations").select("name, logo_path").eq("id", proj.org_id).maybeSingle(),
    supabase.from("sites").select("id, name").eq("project_id", projectId),
    supabase.from("activities").select("id, name, section, boq_qty, rate, planned_start, planned_finish, on_hold_reason").eq("project_id", projectId).eq("archived", false),
    supabase.from("progress_entries").select("activity_id, entry_date, qty").eq("project_id", projectId),
    supabase
      .from("dprs")
      .select("id, report_no, date, site_id, site_status, checkin_ok")
      .eq("project_id", projectId)
      .eq("status", "submitted")
      .gte("date", fromDate)
      .order("date", { ascending: true }),
    supabase.from("dpr_activity_rows").select("dpr_id, skilled, unskilled").eq("project_id", projectId),
    supabase.from("notices").select("reference, status, text").eq("project_id", projectId).neq("status", "Closed"),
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
    projectStart: proj.start_date,
    projectEnd: proj.end_date,
    todayIso,
  });

  const siteMap = new Map((sitesRes.data ?? []).map((s) => [s.id, s.name]));
  const labourByDpr = new Map<string, { skilled: number; unskilled: number }>();
  for (const r of dprRowsRes.data ?? []) {
    const cur = labourByDpr.get(r.dpr_id) ?? { skilled: 0, unskilled: 0 };
    cur.skilled += Number(r.skilled || 0);
    cur.unskilled += Number(r.unskilled || 0);
    labourByDpr.set(r.dpr_id, cur);
  }

  let logoBytes: Uint8Array | undefined;
  let logoMimeType: string | undefined;
  if (orgRes.data?.logo_path && !String(orgRes.data.logo_path).startsWith("http")) {
    const { data: blob } = await supabase.storage.from("project-documents").download(orgRes.data.logo_path);
    if (blob) {
      logoBytes = new Uint8Array(await blob.arrayBuffer());
      logoMimeType = blob.type;
    }
  }

  const reportInput = {
    period: (period === "monthly" ? "monthly" : "weekly") as "weekly" | "monthly",
    organisationName: orgRes.data?.name || "SiteTrack Consultant",
    logoBytes,
    logoMimeType,
    projectName: proj.name,
    projectCode: proj.code || undefined,
    fromDate,
    toDate: todayIso,
    overallPct: metrics.overallPct,
    behindDays: metrics.behindDays,
    sections: metrics.sections,
    dprs: (dprsRes.data ?? []).map((d) => {
      const l = labourByDpr.get(d.id) ?? { skilled: 0, unskilled: 0 };
      return {
        reportNo: d.report_no,
        date: d.date,
        site: (d.site_id && siteMap.get(d.site_id)) || "Main Site",
        siteStatus: d.site_status || "Working",
        checkin: d.checkin_ok === false ? "Away from site" : "Inside geofence",
        skilled: l.skilled,
        unskilled: l.unskilled,
      };
    }),
    openNotices: (noticesRes.data ?? []).map((n) => ({
      reference: n.reference || "-",
      status: n.status || "New",
      text: n.text,
    })),
  };

  if (format === "xlsx") {
    const bytes = buildCompiledReportExcel(reportInput);
    return new NextResponse(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="SiteTrack-${reportInput.period}-${safeName}-${todayIso}.xlsx"`,
      },
    });
  }

  const pdfBytes = await buildCompiledReportPdf(reportInput);
  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="SiteTrack-${reportInput.period}-${safeName}-${todayIso}.pdf"`,
    },
  });
}
