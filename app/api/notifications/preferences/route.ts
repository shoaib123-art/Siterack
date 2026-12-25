import { NextResponse } from "next/server";
import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from "@/lib/notifications";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data } = await supabase
    .from("users")
    .select("notification_prefs")
    .eq("id", user.id)
    .single();

  return NextResponse.json({
    prefs: { ...DEFAULT_NOTIFICATION_PREFS, ...((data?.notification_prefs as Partial<NotificationPrefs>) ?? {}) },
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

  const body = (await request.json()) as Partial<NotificationPrefs>;
  const merged: NotificationPrefs = {
    ...DEFAULT_NOTIFICATION_PREFS,
    ...body,
    channels: {
      ...DEFAULT_NOTIFICATION_PREFS.channels,
      ...(body.channels ?? {}),
    },
  };

  const { error } = await supabase
    .from("users")
    .update({ notification_prefs: merged })
    .eq("id", user.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ prefs: merged });
}
