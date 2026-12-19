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

  const body = (await request.json()) as { title?: string; due_date?: string };
  if (!body.title?.trim() || !body.due_date) {
    return NextResponse.json({ error: "Title and due date are required" }, { status: 400 });
  }

  const { data: milestone, error } = await supabase
    .from("milestones")
    .insert({
      org_id: proj.org_id,
      project_id: projectId,
      title: body.title.trim(),
      due_date: body.due_date,
      status: "not_started",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ milestone }, { status: 201 });
}
