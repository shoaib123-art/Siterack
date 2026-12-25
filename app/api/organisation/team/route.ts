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
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const [usersRes, invRes] = await Promise.all([
    supabase
      .from("users")
      .select("id, name, email, role, phone, disabled, created_at")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: true }),
    supabase
      .from("project_invitations")
      .select("id, email, role, project_id, accepted_at, created_at")
      .eq("org_id", profile.org_id)
      .is("accepted_at", null)
      .order("created_at", { ascending: false }),
  ]);

  return NextResponse.json({
    users: usersRes.data ?? [],
    invitations: invRes.data ?? [],
    currentUserRole: profile.role,
  });
}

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
    return NextResponse.json({ error: "Only Admins can invite team members." }, { status: 403 });
  }

  const body = (await request.json()) as {
    email?: string;
    role?: "admin" | "consultant" | "viewer";
    projectId?: string;
  };

  if (!body.email?.trim() || !body.email.includes("@")) {
    return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
  }

  let projectId = body.projectId;
  if (!projectId) {
    const { data: firstProj } = await supabase
      .from("projects")
      .select("id")
      .eq("org_id", profile.org_id)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    projectId = firstProj?.id;
  }

  if (!projectId) {
    return NextResponse.json({ error: "Create a project before inviting colleagues." }, { status: 400 });
  }

  const role = body.role === "admin" || body.role === "viewer" ? body.role : "consultant";
  const { data: invitation, error } = await supabase
    .from("project_invitations")
    .insert({
      org_id: profile.org_id,
      project_id: projectId,
      email: body.email.trim().toLowerCase(),
      role,
      invited_by: user.id,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  await supabase.from("audit_log").insert({
    org_id: profile.org_id,
    project_id: projectId,
    user_id: user.id,
    action: "user_invited",
    entity: "invitation",
    entity_id: invitation.id,
    meta_json: { email: invitation.email, role },
  });

  return NextResponse.json({ invitation }, { status: 201 });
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
    return NextResponse.json({ error: "Only Admins can manage users." }, { status: 403 });
  }

  const body = (await request.json()) as {
    userId: string;
    role?: "admin" | "consultant" | "viewer";
    disabled?: boolean;
  };

  if (!body.userId) {
    return NextResponse.json({ error: "userId is required." }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (body.role === "admin" || body.role === "consultant" || body.role === "viewer") {
    patch.role = body.role;
  }
  if (typeof body.disabled === "boolean") {
    patch.disabled = body.disabled;
  }

  const { data: updated, error } = await supabase
    .from("users")
    .update(patch)
    .eq("id", body.userId)
    .eq("org_id", profile.org_id)
    .select("id, name, email, role, disabled")
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Could not update user." }, { status: 400 });
  }

  await supabase.from("audit_log").insert({
    org_id: profile.org_id,
    user_id: user.id,
    action: "user_updated",
    entity: "user",
    entity_id: updated.id,
    meta_json: patch,
  });

  return NextResponse.json({ user: updated });
}
