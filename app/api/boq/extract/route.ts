import { NextResponse } from "next/server";
import { parseExcelBoq } from "@/lib/boq/excel-parser";
import { getBoqVisionProvider } from "@/lib/boq/vision-provider";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const MAX_BOQ_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");
  const projectId = String(form.get("projectId") ?? "").trim() || null;

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Please select a BOQ file (Excel, PDF, or photo)." },
      { status: 400 },
    );
  }
  if (file.size > MAX_BOQ_BYTES) {
    return NextResponse.json({ error: "File exceeds the 25 MB limit." }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  // 1. Excel / CSV BOQ
  if (["xlsx", "xls", "csv"].includes(ext)) {
    try {
      const buffer = await file.arrayBuffer();
      const result = parseExcelBoq(buffer);
      return NextResponse.json({
        fileName: file.name,
        provider: "excel-parser",
        ...result,
      });
    } catch {
      return NextResponse.json(
        { error: "Could not read this Excel workbook. Verify it is not password-protected." },
        { status: 400 },
      );
    }
  }

  // 2. Text PDF, Scanned PDF, or Photo via replaceable Vision/OCR provider layer (SPEC S6 & S15)
  if (["pdf", "jpg", "jpeg", "png", "webp"].includes(ext)) {
    try {
      // Check if signed-in organisation has AI enabled (SPEC S15)
      let orgId: string | null = null;
      let userId: string | null = null;
      try {
        const supabase = await createServerSupabaseClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          userId = user.id;
          const { data: profile } = await supabase
            .from("users")
            .select("org_id, organisations(ai_enabled)")
            .eq("id", user.id)
            .single();
          orgId = profile?.org_id ?? null;
          const orgRel = profile?.organisations as { ai_enabled?: boolean } | null;
          if (orgRel && orgRel.ai_enabled === false) {
            return NextResponse.json(
              { error: "AI extraction is switched off in your organisation settings." },
              { status: 403 },
            );
          }
        }
      } catch {
        // Allow local testing even before signing in
      }

      const provider = getBoqVisionProvider();
      const arrayBuf = await file.arrayBuffer();
      const result = await provider.extractFromDocument({
        buffer: Buffer.from(arrayBuf),
        mimeType: file.type || (ext === "pdf" ? "application/pdf" : `image/${ext}`),
        fileName: file.name,
      });

      // Log every AI/OCR extraction call to audit_log (SPEC S9 & S15)
      if (orgId && userId) {
        try {
          const supabase = await createServerSupabaseClient();
          await supabase.from("audit_log").insert({
            org_id: orgId,
            project_id: projectId,
            user_id: userId,
            action: "ai_boq_extraction",
            entity: "boq_import",
            entity_id: file.name,
            meta_json: { provider: result.provider, rows: result.rows.length },
          });
        } catch {
          // Non-blocking audit write
        }
      }

      return NextResponse.json({
        fileName: file.name,
        ...result,
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Could not extract BOQ from this PDF/photo. Please try again.",
        },
        { status: 400 },
      );
    }
  }

  return NextResponse.json(
    { error: "Unsupported file type. Upload Excel (.xlsx/.xls/.csv), PDF, or JPG/PNG photo." },
    { status: 400 },
  );
}
