import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const form = await request.formData();
  const projectId = String(form.get("projectId") ?? "").trim();
  const dprId = String(form.get("dprId") ?? "").trim();
  const caption = String(form.get("caption") ?? "").trim();
  const activityId = String(form.get("activityId") ?? "").trim() || null;
  const latRaw = form.get("lat");
  const lngRaw = form.get("lng");
  const lat = latRaw ? Number(latRaw) : null;
  const lng = lngRaw ? Number(lngRaw) : null;
  const file = form.get("file");

  if (!projectId || !dprId || !caption) {
    return NextResponse.json({ error: "projectId, dprId, and caption are required." }, { status: 400 });
  }
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Please attach a site photo." }, { status: 400 });
  }
  if (file.size > MAX_PHOTO_BYTES) {
    return NextResponse.json({ error: "Photo exceeds the 5 MB limit." }, { status: 400 });
  }

  const { data: proj } = await supabase
    .from("projects")
    .select("id, org_id")
    .eq("id", projectId)
    .single();
  if (!proj) {
    return NextResponse.json({ error: "Project not found or access denied." }, { status: 403 });
  }

  const photoId = crypto.randomUUID();
  const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const storagePath = `${proj.org_id}/${proj.id}/${dprId}/${photoId}.${ext}`;
  const buffer = await file.arrayBuffer();

  const { error: upErr } = await supabase.storage
    .from("dpr-photos")
    .upload(storagePath, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
  if (upErr) {
    return NextResponse.json({ error: upErr.message }, { status: 400 });
  }

  const takenAt = new Date().toISOString();
  const { data: inserted, error: dbErr } = await supabase
    .from("photos")
    .insert({
      id: photoId,
      org_id: proj.org_id,
      project_id: proj.id,
      dpr_id: dprId,
      activity_id: activityId,
      file_url: storagePath,
      lat: lat && !Number.isNaN(lat) ? lat : null,
      lng: lng && !Number.isNaN(lng) ? lng : null,
      taken_at: takenAt,
      caption,
    })
    .select()
    .single();

  if (dbErr || !inserted) {
    await supabase.storage.from("dpr-photos").remove([storagePath]);
    return NextResponse.json({ error: dbErr?.message ?? "Could not save photo." }, { status: 403 });
  }

  return NextResponse.json({ photo: inserted }, { status: 201 });
}
