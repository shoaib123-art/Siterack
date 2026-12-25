import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PDFDocument } from "pdf-lib";

// Transpile & import lib/dpr/pdf-generator.ts via Node's native TS stripping or dynamic check
// We test the actual TypeScript module using esbuild/tsc or direct ESM import (Node 22+ supports .ts)
const modUrl = new URL("../lib/dpr/pdf-generator.ts", import.meta.url);
const { generateDprPdf } = await import(modUrl.href);

// 1x1 transparent PNG data URL to verify signature embedding
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function runTests() {
  // Test 1: Full company-format DPR PDF (inside geofence, with signature, photos metadata, unicode chars)
  const pdfBytes = await generateDprPdf({
    organisationName: "Armaco Engineering Consultants",
    projectName: "Primary School Reconstruction – Site 12",
    projectCode: "PSR-12-2026",
    employer: "Education Department KP",
    consultant: "Armaco Engineering Consultants",
    contractor: "Al-Faisal Builders",
    siteName: "Site 12 · Nowshera",
    scope: "Rebuild 6 classrooms, boundary wall & external works (m³)",
    reportNo: "DPR-045",
    dateIso: "2026-12-25",
    weather: "Sunny",
    siteStatus: "Working",
    checkinTime: "2026-12-25T08:42:00.000Z",
    checkinOk: true,
    rows: [
      {
        sno: 1,
        name: "Brick masonry in walls (1:4 cement sand mortar)",
        skilled: 8,
        unskilled: 10,
        materials: [
          { name: "Bricks", status: "available" },
          { name: "Cement", status: "low" },
          { name: "Sand", status: "available" },
        ],
        equipment: [{ name: "Concrete Mixer", status: "working" }],
      },
      {
        sno: 2,
        name: "RCC columns (1:2:4 mix) – Ground floor",
        skilled: 6,
        unskilled: 8,
        materials: [{ name: "Steel bars", status: "available" }],
        equipment: [{ name: "Vibrator", status: "breakdown" }],
      },
    ],
    quantities: [
      { sno: 1, name: "Excavation for foundation", unit: "cum", boqQty: 180, doneToDate: 180, todayQty: 0, percent: 100 },
      { sno: 2, name: "Brick masonry in walls", unit: "cum", boqQty: 240, doneToDate: 145, todayQty: 12.5, percent: 60.4 },
      { sno: 3, name: "RCC columns", unit: "cum", boqQty: 65, doneToDate: 28, todayQty: 4.2, percent: 43.1 },
    ],
    photos: [
      {
        caption: "East wall brick masonry course 8",
        activityName: "Brick masonry in walls",
        gps: "34.0151° N, 71.9747° E",
        takenAt: "25 Dec 2026, 09:15",
      },
      {
        caption: "Column C5 reinforcement check prior to pouring",
        activityName: "RCC columns",
        gps: "34.0152° N, 71.9748° E",
        takenAt: "25 Dec 2026, 11:30",
      },
    ],
    tomorrowPlan: "Continue east wall masonry and pour concrete for Column C5 & C6 after curing.",
    issues: [
      { type: "Material", description: "Cement stock below 3-day buffer — contractor asked to deliver 100 bags.", owner: "Contractor" },
    ],
    notices: [
      { reference: "NTC-014", deadline: "28 Dec 2026", status: "Repeated", text: "Provide cube test certificates for Batch 4 RCC before slab shuttering." },
    ],
    inspectorName: "Engr. Shoaib Muhammad (Resident Engineer)",
    signatureDataUrl: TINY_PNG_DATA_URL,
  });

  assert.ok(pdfBytes instanceof Uint8Array, "Output should be Uint8Array");
  assert.ok(pdfBytes.length > 2500, `PDF should be > 2.5KB (got ${pdfBytes.length})`);
  const header = Buffer.from(pdfBytes.slice(0, 7)).toString("ascii");
  assert.equal(header, "%PDF-1.", "Valid PDF header");

  const parsed = await PDFDocument.load(pdfBytes);
  assert.ok(parsed.getPageCount() >= 1, "PDF must have at least 1 page");

  // Write a sample copy to samples/ (gitignored) so the user can inspect it directly
  const sampleOut = path.resolve("samples", "generated-dpr-sample.pdf");
  fs.mkdirSync(path.dirname(sampleOut), { recursive: true });
  fs.writeFileSync(sampleOut, pdfBytes);
  console.log(`PASS 1: Full company-format DPR PDF generated (${pdfBytes.length} bytes, ${parsed.getPageCount()} page(s)) -> samples/generated-dpr-sample.pdf`);

  // Test 2: Away-from-site flagged DPR with Stopped status and empty optional sections
  const awayBytes = await generateDprPdf({
    organisationName: "Armaco Engineering Consultants",
    projectName: "Primary School Reconstruction",
    siteName: "Site 12",
    reportNo: "DPR-046",
    dateIso: "2026-12-26",
    weather: "Rain",
    siteStatus: "Stopped",
    stoppedReason: "Heavy rain flooded excavation trench",
    checkinOk: false,
    awayReason: "Submitted from consultant camp office due to road closure",
    rows: [],
    quantities: [],
    photos: [],
    tomorrowPlan: "Pump out water and inspect trench stability.",
    issues: [],
    notices: [],
    inspectorName: "Resident Engineer",
    signatureDataUrl: null,
  });
  const parsedAway = await PDFDocument.load(awayBytes);
  assert.ok(parsedAway.getPageCount() === 1, "Minimal away-from-site DPR should fit on 1 page");
  console.log(`PASS 2: Away-from-site & Stopped DPR PDF generated (${awayBytes.length} bytes, ${parsedAway.getPageCount()} page)`);

  console.log("ALL 2 DPR PDF TESTS PASSED");
}

runTests().catch((err) => {
  console.error("DPR PDF TEST FAILED:", err);
  process.exit(1);
});
