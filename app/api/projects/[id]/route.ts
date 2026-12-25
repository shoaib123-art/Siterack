import { NextResponse } from "next/server";
import { computeMilestoneStatus } from "@/lib/milestones";
import { percentDone } from "@/lib/status";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [projRes, sitesRes, msRes, staffRes, invRes, actRes, progRes] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase.from("sites").select("*").eq("project_id", id).order("created_at", { ascending: true }),
    supabase.from("milestones").select("*").eq("project_id", id).order("due_date", { ascending: true }),
    supabase.from("staff").select("*").eq("project_id", id).order("created_at", { ascending: true }),
    supabase
      .from("project_invitations")
      .select("id, email, role, accepted_at, created_at")
      .eq("project_id", id)
      .order("created_at", { ascending: false }),
    supabase
      .from("activities")
      .select("id, name, boq_qty")
      .eq("project_id", id)
      .eq("archived", false),
    supabase.from("progress_entries").select("activity_id, qty").eq("project_id", id),
  ]);

  if (projRes.error || !projRes.data) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  const doneByAct = new Map<string, number>();
  for (const p of progRes.data ?? []) {
    doneByAct.set(p.activity_id, (doneByAct.get(p.activity_id) ?? 0) + Number(p.qty || 0));
  }
  const actMap = new Map(
    (actRes.data ?? []).map((a) => [
      a.id,
      {
        name: a.name,
        pct: percentDone(doneByAct.get(a.id) ?? 0, 0, Number(a.boq_qty || 0)),
      },
    ]),
  );

  const enrichedMilestones = (msRes.data ?? []).map((m) => {
    const linkedIds = Array.isArray(m.linked_activity_ids) ? (m.linked_activity_ids as string[]) : [];
    const linkedPcts = linkedIds.map((aid) => actMap.get(aid)?.pct ?? 0);
    const linkedNames = linkedIds.map((aid) => actMap.get(aid)?.name).filter(Boolean) as string[];
    const calc = computeMilestoneStatus({
      dueDate: m.due_date,
      linkedActivityPcts: linkedPcts,
      todayIso,
    });
    return {
      ...m,
      computed_pct: calc.pct,
      computed_status: calc.status,
      overdue: calc.overdue,
      linked_activity_names: linkedNames,
    };
  });

  return NextResponse.json({
    project: projRes.data,
    sites: sitesRes.data ?? [],
    milestones: enrichedMilestones,
    staff: staffRes.data ?? [],
    invitations: invRes.data ?? [],
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as {
    name?: string;
    code?: string;
    employer?: string;
    consultant?: string;
    contractor?: string;
    scope?: string;
    contract_value?: number | string;
    budget?: number | string;
    start_date?: string;
    end_date?: string;
    site?: {
      id?: string;
      name?: string;
      address?: string;
      lat?: number | null;
      lng?: number | null;
      geofence_radius_m?: number;
    };
  };

  const toNum = (v?: number | string) => {
    if (v === undefined || v === "") return null;
    const n = Number(String(v).replace(/,/g, ""));
    return Number.isNaN(n) ? null : n;
  };

  const { data: updated, error } = await supabase
    .from("projects")
    .update({
      name: body.name?.trim(),
      code: body.code?.trim() || null,
      employer: body.employer?.trim() || null,
      consultant: body.consultant?.trim() || null,
      contractor: body.contractor?.trim() || null,
      scope: body.scope?.trim() || null,
      contract_value: toNum(body.contract_value),
      budget: toNum(body.budget),
      start_date: body.start_date || null,
      end_date: body.end_date || null,
    })
    .eq("id", id)
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Could not update project" }, { status: 400 });
  }

  if (body.site) {
    if (body.site.id) {
      await supabase
        .from("sites")
        .update({
          name: body.site.name?.trim() || "Main Site",
          address: body.site.address?.trim() || null,
          lat: body.site.lat ?? null,
          lng: body.site.lng ?? null,
          geofence_radius_m: body.site.geofence_radius_m ?? 100,
        })
        .eq("id", body.site.id);
    } else {
      await supabase.from("sites").insert({
        org_id: updated.org_id,
        project_id: updated.id,
        name: body.site.name?.trim() || "Main Site",
        address: body.site.address?.trim() || null,
        lat: body.site.lat ?? null,
        lng: body.site.lng ?? null,
        geofence_radius_m: body.site.geofence_radius_m ?? 100,
      });
    }
  }

  return NextResponse.json({ project: updated });
}
