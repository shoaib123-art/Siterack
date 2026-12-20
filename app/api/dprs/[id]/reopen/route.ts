import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function POST(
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

  const body = (await request.json()) as { reason?: string };
  if (!body.reason?.trim()) {
    return NextResponse.json({ error: "A logged reason is required to reopen a submitted DPR." }, { status: 400 });
  }

  const { data: dpr } = await supabase
    .from("dprs")
    .select("id, org_id, project_id, report_no, status")
    .eq("id", id)
    .single();
  if (!dpr) {
    return NextResponse.json({ error: "DPR not found." }, { status: 404 });
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("id", user.id)
    .single();
  const { data: membership } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", dpr.project_id)
    .eq("user_id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin" || membership?.role === "admin";
  if (!isAdmin) {
    return NextResponse.json({ error: "Only Admins can reopen a submitted DPR." }, { status: 403 });
  }

  const { error } = await supabase
    .from("dprs")
    .update({ status: "draft", updated_at: new Date().toISOString() })
    .eq("id", dpr.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  await supabase.from("audit_log").insert({
    org_id: dpr.org_id,
    project_id: dpr.project_id,
    user_id: user.id,
    action: "dpr_reopened",
    entity: "dpr",
    entity_id: dpr.id,
    meta_json: { reportNo: dpr.report_no, reason: body.reason.trim() },
  });

  return NextResponse.json({ reopened: true });
}
