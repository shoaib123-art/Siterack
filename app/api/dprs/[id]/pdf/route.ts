import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const SIGNED_URL_EXPIRY_SECONDS = 900; // 15 minutes (SPEC S9 private expiring links)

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

  const { data: dpr, error } = await supabase
    .from("dprs")
    .select("id, report_no, date, pdf_url, status")
    .eq("id", id)
    .single();

  if (error || !dpr) {
    return NextResponse.json({ error: "DPR not found" }, { status: 404 });
  }

  if (!dpr.pdf_url) {
    return NextResponse.json({ error: "PDF not generated for this DPR yet." }, { status: 404 });
  }

  const { data: signed, error: signErr } = await supabase.storage
    .from("dpr-pdfs")
    .createSignedUrl(dpr.pdf_url, SIGNED_URL_EXPIRY_SECONDS);

  if (signErr || !signed?.signedUrl) {
    return NextResponse.json({ error: "Could not sign DPR PDF link." }, { status: 500 });
  }

  return NextResponse.json({
    reportNo: dpr.report_no,
    date: dpr.date,
    signedUrl: signed.signedUrl,
  });
}
