import { NextResponse } from "next/server";
import { computeHomeMetrics } from "@/lib/home-metrics";
import { createServerSupabaseClient } from "@/lib/supabase/server";

function formatInitials(name: string | null | undefined): string {
  if (!name) return "RE";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "RE";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatAuditText(action: string, meta: Record<string, unknown> | null): string {
  const m = meta ?? {};
  switch (action) {
    case "dpr_submitted":
      return `Submitted ${String(m.reportNo ?? "Daily Progress Report")}`;
    case "dpr_reopened":
      return `Reopened DPR (${String(m.reason ?? "Admin action")})`;
    case "document_uploaded":
      return `Uploaded ${String(m.title ?? "document")} (${String(m.category ?? "Project Data")})`;
    case "document_deleted":
      return `Deleted ${String(m.title ?? "document")}`;
    case "boq_confirmed":
      return `Confirmed BOQ ${String(m.revision ?? "")} (${String(m.activityCount ?? "")} activities)`.trim();
    case "progress_updated":
      return `Updated progress quantity on tracking sheet`;
    default:
      return action.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
  }
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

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

  const [projRes, siteRes, actRes, progRes, docsRes, auditRes, profileRes] = await Promise.all([
    supabase
      .from("projects")
      .select("id, org_id, name, start_date, end_date")
      .eq("id", projectId)
      .single(),
    supabase.from("sites").select("name").eq("project_id", projectId).order("created_at").limit(1),
    supabase
      .from("activities")
      .select("id, name, section, boq_qty, rate, planned_start, planned_finish, on_hold_reason")
      .eq("project_id", projectId)
      .eq("archived", false),
    supabase
      .from("progress_entries")
      .select("activity_id, entry_date, qty")
      .eq("project_id", projectId),
    supabase
      .from("documents")
      .select("id, category, revision, created_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false }),
    supabase
      .from("audit_log")
      .select("id, action, meta_json, created_at, user_id")
      .eq("project_id", projectId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("users").select("name").eq("id", user.id).maybeSingle(),
  ]);

  if (projRes.error || !projRes.data) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const orgRes = await supabase
    .from("organisations")
    .select("delay_threshold_pct, critical_threshold_pct")
    .eq("id", projRes.data.org_id)
    .maybeSingle();

  const thresholds = {
    delayed: Number(orgRes.data?.delay_threshold_pct ?? 10),
    critical: Number(orgRes.data?.critical_threshold_pct ?? 20),
  };

  const metrics = computeHomeMetrics({
    activities: (actRes.data ?? []).map((a) => ({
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
    projectStart: projRes.data.start_date,
    projectEnd: projRes.data.end_date,
    todayIso,
    thresholds,
  });

  const docs = docsRes.data ?? [];
  const drawingsDocs = docs.filter((d) => d.category === "Drawings");
  const boqDocs = docs.filter((d) => d.category === "BOQ");

  const actorInitials = formatInitials(profileRes.data?.name ?? user.email);

  const lastUpdates = (auditRes.data ?? []).map((a) => ({
    id: a.id,
    text: formatAuditText(a.action, (a.meta_json as Record<string, unknown> | null) ?? null),
    by: actorInitials,
    when: formatWhen(a.created_at),
  }));

  const endDisplay = projRes.data.end_date
    ? projRes.data.end_date.replace(/-/g, "/")
    : "TBD";

  return NextResponse.json({
    projectName: projRes.data.name,
    siteName: siteRes.data?.[0]?.name ?? "Main Site",
    endDate: endDisplay,
    userName: profileRes.data?.name ?? user.email ?? "Resident Engineer",
    userInitials: actorInitials,
    activityCount: (actRes.data ?? []).length,
    pinned: {
      drawingsCount: drawingsDocs.length,
      drawingsHref: drawingsDocs[0] ? `/project-data/${drawingsDocs[0].id}` : "/project-data",
      boqRevision: boqDocs[0]?.revision ?? "Rev 1",
      boqHref: boqDocs[0] ? `/project-data/${boqDocs[0].id}` : "/project-data",
    },
    metrics,
    lastUpdates,
  });
}
