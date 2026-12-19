import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id: projectId } = await context.params;
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: proj } = await supabase
    .from("projects")
    .select("org_id")
    .eq("id", projectId)
    .single();

  if (!proj) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = (await request.json()) as {
    email?: string;
    name?: string;
    role?: "admin" | "consultant" | "viewer";
    organisation?: string;
    phone?: string;
    duties?: string;
  };

  if (body.email?.trim()) {
    const email = body.email.trim().toLowerCase();
    const role = body.role ?? "consultant";

    const { error: invErr } = await supabase.from("project_invitations").upsert(
      {
        org_id: proj.org_id,
        project_id: projectId,
        email,
        role,
        invited_by: user.id,
      },
      { onConflict: "project_id,email" },
    );

    if (invErr) {
      return NextResponse.json({ error: invErr.message }, { status: 400 });
    }

    // If user already exists in the same org, add directly to project_members
    const { data: existingUser } = await supabase
      .from("users")
      .select("id")
      .eq("org_id", proj.org_id)
      .ilike("email", email)
      .maybeSingle();

    if (existingUser) {
      await supabase.from("project_members").upsert(
        {
          project_id: projectId,
          user_id: existingUser.id,
          org_id: proj.org_id,
          role,
        },
        { onConflict: "project_id,user_id" },
      );
    }
  }

  if (body.name?.trim()) {
    const { data: staff, error: staffErr } = await supabase
      .from("staff")
      .insert({
        org_id: proj.org_id,
        project_id: projectId,
        name: body.name.trim(),
        role: body.role ?? "consultant",
        organisation: body.organisation?.trim() || null,
        phone: body.phone?.trim() || null,
        duties: body.duties?.trim() || null,
      })
      .select()
      .single();

    if (staffErr) {
      return NextResponse.json({ error: staffErr.message }, { status: 400 });
    }

    return NextResponse.json({ staff }, { status: 201 });
  }

  return NextResponse.json({ invited: true }, { status: 201 });
}
