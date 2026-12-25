import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { PDFDocument } from "pdf-lib";
import * as XLSX from "xlsx";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !specifier.endsWith(".ts") && !specifier.endsWith(".mjs")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { buildCompiledReportPdf, buildCompiledReportExcel, buildDocumentRegisterExcel } =
  await import(new URL("../lib/exports/compiled-report.ts", import.meta.url).href);

const TINY_PNG = Uint8Array.from(
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);

async function runTests() {
  const sample = {
    period: "weekly",
    organisationName: "Armaco Engineering Consultants",
    logoBytes: TINY_PNG,
    logoMimeType: "image/png",
    projectName: "Primary School Reconstruction",
    projectCode: "PSR-12",
    fromDate: "2026-12-18",
    toDate: "2026-12-25",
    overallPct: 48.5,
    behindDays: 6,
    sections: [
      { name: "Substructure", pct: 100 },
      { name: "Superstructure", pct: 42.3 },
    ],
    dprs: [
      { reportNo: "DPR-044", date: "2026-12-24", site: "Site 12", siteStatus: "Working", checkin: "Inside geofence", skilled: 14, unskilled: 18 },
      { reportNo: "DPR-045", date: "2026-12-25", site: "Site 12", siteStatus: "Working", checkin: "Inside geofence", skilled: 16, unskilled: 20 },
    ],
    openNotices: [
      { reference: "NTC-014", status: "Repeated", text: "Provide Batch 4 cube test certificates." },
    ],
  };

  const pdfBytes = await buildCompiledReportPdf(sample);
  const parsedPdf = await PDFDocument.load(pdfBytes);
  assert.ok(parsedPdf.getPageCount() >= 1);
  console.log(`PASS 1: Weekly compiled report PDF with org logo valid (${pdfBytes.length} bytes)`);

  const xlsxBytes = buildCompiledReportExcel(sample);
  const wb = XLSX.read(xlsxBytes, { type: "array" });
  assert.deepEqual(wb.SheetNames, ["DPR Summary", "Sections"]);
  console.log(`PASS 2: Weekly compiled report Excel valid (${xlsxBytes.length} bytes)`);

  const regBytes = buildDocumentRegisterExcel("Primary School Reconstruction", [
    { category: "Drawings", title: "Architectural Plans", docNo: "DWG-01", revision: "Rev 2", docDate: "2026-11-01", fileType: "PDF", remarks: "IFC" },
  ]);
  const regWb = XLSX.read(regBytes, { type: "array" });
  assert.equal(regWb.SheetNames[0], "Document Register");
  console.log(`PASS 3: Document Register Excel valid (${regBytes.length} bytes)`);

  console.log("ALL 3 B14 REPORT TESTS PASSED");
}

runTests().catch((err) => {
  console.error("B14 TEST FAILED:", err);
  process.exit(1);
});
