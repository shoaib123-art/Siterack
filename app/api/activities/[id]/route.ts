import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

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
    sort_order?: number;
    archived?: boolean;
    archive_reason?: string;
    boq_qty?: number;
  };

  if (body.archived && !body.archive_reason?.trim()) {
    return NextResponse.json(
      { error: "A reason is required to archive an activity." },
      { status: 400 },
    );
  }

  const patch: Record<string, unknown> = {};
  if (body.name !== undefined) patch.name = body.name.trim();
  if (body.sort_order !== undefined) patch.sort_order = body.sort_order;
  if (body.archived !== undefined) patch.archived = body.archived;
  if (body.archive_reason !== undefined) patch.archive_reason = body.archive_reason.trim();
  if (body.boq_qty !== undefined) patch.boq_qty = body.boq_qty;

  const { data: updated, error } = await supabase
    .from("activities")
    .update(patch)
    .eq("id", id)
    .select()
    .single();

  if (error || !updated) {
    return NextResponse.json({ error: error?.message ?? "Could not update activity." }, { status: 403 });
  }

  await supabase.from("audit_log").insert({
    org_id: updated.org_id,
    project_id: updated.project_id,
    user_id: user.id,
    action: body.archived ? "activity_archived" : "activity_updated",
    entity: "activity",
    entity_id: updated.id,
    meta_json: patch,
  });

  return NextResponse.json({ activity: updated });
}

export async function DELETE(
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

  // SPEC S5.3: An activity with recorded progress cannot be deleted, only archived with a reason.
  const { count: progressCount } = await supabase
    .from("progress_entries")
    .select("id", { count: "exact", head: true })
    .eq("activity_id", id);

  if ((progressCount ?? 0) > 0) {
    return NextResponse.json(
      { error: "Activities with recorded progress cannot be deleted — archive with a reason instead." },
      { status: 400 },
    );
  }

  const { data: act } = await supabase
    .from("activities")
    .select("id, org_id, project_id, name")
    .eq("id", id)
    .single();

  if (!act) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }

  const { error } = await supabase.from("activities").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  await supabase.from("audit_log").insert({
    org_id: act.org_id,
    project_id: act.project_id,
    user_id: user.id,
    action: "activity_deleted",
    entity: "activity",
    entity_id: act.id,
    meta_json: { name: act.name },
  });

  return NextResponse.json({ deleted: true });
}
