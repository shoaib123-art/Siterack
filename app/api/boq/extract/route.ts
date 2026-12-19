import { NextResponse } from "next/server";
import { parseExcelBoq } from "@/lib/boq/excel-parser";

const MAX_BOQ_BYTES = 25 * 1024 * 1024; // 25 MB

export async function POST(request: Request) {
  const form = await request.formData();
  const file = form.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "Please select a BOQ Excel file (.xlsx, .xls, .csv)." }, { status: 400 });
  }
  if (file.size > MAX_BOQ_BYTES) {
    return NextResponse.json({ error: "File exceeds the 25 MB limit." }, { status: 400 });
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!["xlsx", "xls", "csv"].includes(ext)) {
    return NextResponse.json(
      { error: "For Excel import, please upload .xlsx, .xls, or .csv. PDF & photo OCR is added in B5." },
      { status: 400 },
    );
  }

  try {
    const buffer = await file.arrayBuffer();
    const result = parseExcelBoq(buffer);
    return NextResponse.json({
      fileName: file.name,
      ...result,
    });
  } catch {
    return NextResponse.json(
      { error: "Could not read this Excel workbook. Please verify it is not password-protected." },
      { status: 400 },
    );
  }
}
