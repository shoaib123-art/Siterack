import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: projects, error } = await supabase
    .from("projects")
    .select(
      "id, org_id, name, code, employer, consultant, contractor, scope, contract_value, budget, start_date, end_date",
    )
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ projects: projects ?? [] });
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile, error: profErr } = await supabase
    .from("users")
    .select("org_id, role")
    .eq("id", user.id)
    .single();

  if (profErr || !profile) {
    return NextResponse.json({ error: "User profile not found" }, { status: 403 });
  }
  if (profile.role !== "admin") {
    return NextResponse.json({ error: "Only Admins can create projects" }, { status: 403 });
  }

  const body = (await request.json()) as {
    name?: string;
    code?: string;
    scope?: string;
    siteName?: string;
    siteAddress?: string;
    district?: string;
    lat?: number;
    lng?: number;
    geofenceRadiusM?: number;
  };

  if (!body.name?.trim()) {
    return NextResponse.json({ error: "Project name is required" }, { status: 400 });
  }

  const { data: project, error: insertErr } = await supabase
    .from("projects")
    .insert({
      org_id: profile.org_id,
      name: body.name.trim(),
      code: body.code?.trim() || null,
      scope: body.scope?.trim() || null,
    })
    .select()
    .single();

  if (insertErr || !project) {
    return NextResponse.json({ error: insertErr?.message ?? "Could not create project" }, { status: 400 });
  }

  // Create default site for this project
  await supabase.from("sites").insert({
    org_id: profile.org_id,
    project_id: project.id,
    name: body.siteName?.trim() || "Main Site",
    address: body.siteAddress?.trim() || null,
    district: body.district?.trim() || null,
    lat: typeof body.lat === "number" ? body.lat : null,
    lng: typeof body.lng === "number" ? body.lng : null,
    geofence_radius_m: body.geofenceRadiusM ?? 100,
  });

  await supabase.from("audit_log").insert({
    org_id: profile.org_id,
    project_id: project.id,
    user_id: user.id,
    action: "project_created",
    entity: "project",
    entity_id: project.id,
    meta_json: { name: project.name },
  });

  return NextResponse.json({ project }, { status: 201 });
}
