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

  const { data: profile } = await supabase
    .from("users")
    .select("org_id, role")
    .eq("id", user.id)
    .single();
  if (!profile) {
    return NextResponse.json({ error: "User profile not found" }, { status: 404 });
  }

  const { data: org, error } = await supabase
    .from("organisations")
    .select("*")
    .eq("id", profile.org_id)
    .single();

  if (error || !org) {
    return NextResponse.json({ error: "Organisation not found" }, { status: 404 });
  }

  let logoSignedUrl: string | null = null;
  if (org.logo_url && !String(org.logo_url).startsWith("http")) {
    const { data: signed } = await supabase.storage
      .from("project-documents")
      .createSignedUrl(org.logo_url, 900);
    logoSignedUrl = signed?.signedUrl ?? null;
  }

  return NextResponse.json({
    organisation: org,
    logoSignedUrl,
    userRole: profile.role,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from("users")
    .select("org_id, role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json(
      { error: "Only Admins can update organisation settings." },
      { status: 403 },
    );
  }

  const body = (await request.json()) as {
    name?: string;
    delay_threshold_pct?: number;
    critical_threshold_pct?: number;
    default_geofence_radius_m?: number;
    ai_enabled?: boolean;
  };

  const patch: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) patch.name = body.name.trim();
  if (typeof body.delay_threshold_pct === "number" && body.delay_threshold_pct >= 1) {
    patch.delay_threshold_pct = Math.floor(body.delay_threshold_pct);
  }
  if (typeof body.critical_threshold_pct === "number" && body.critical_threshold_pct >= 1) {
    patch.critical_threshold_pct = Math.floor(body.critical_threshold_pct);
  }
  if (typeof body.default_geofence_radius_m === "number" && body.default_geofence_radius_m >= 25) {
    patch.default_geofence_radius_m = Math.floor(body.default_geofence_radius_m);
  }
  if (typeof body.ai_enabled === "boolean") {
    patch.ai_enabled = body.ai_enabled;
  }

  const { data: updated, error } = await supabase
    .from("organisations")
    .update(patch)
    .eq("id", profile.org_id)
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Could not save settings." }, { status: 400 });
  }

  return NextResponse.json({ organisation: updated });
}

/** Upload organisation logo or DPR PDF company template. */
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
    .select("org_id, role")
    .eq("id", user.id)
    .single();

  if (!profile || profile.role !== "admin") {
    return NextResponse.json({ error: "Only Admins can upload branding files." }, { status: 403 });
  }

  const formData = await request.formData();
  const kind = String(formData.get("kind") || "logo"); // "logo" | "dpr_template"
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File is required." }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File must be under 10 MB." }, { status: 400 });
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const storagePath = `org/${profile.org_id}/${kind}-${Date.now()}-${safeName}`;
  const bytes = new Uint8Array(await file.arrayBuffer());

  const { error: upErr } = await supabase.storage
    .from("project-documents")
    .upload(storagePath, bytes, { contentType: file.type || "application/octet-stream", upsert: true });

  if (upErr) {
    return NextResponse.json({ error: upErr.message }, { status: 500 });
  }

  const column = kind === "dpr_template" ? "dpr_template_url" : "logo_url";
  const { data: updated, error: dbErr } = await supabase
    .from("organisations")
    .update({ [column]: storagePath })
    .eq("id", profile.org_id)
    .select()
    .single();

  if (dbErr) {
    return NextResponse.json({ error: dbErr.message }, { status: 400 });
  }

  return NextResponse.json({ organisation: updated, fileName: safeName }, { status: 201 });
}
