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

const { computeMilestoneStatus } = await import(new URL("../lib/milestones.ts", import.meta.url).href);
const { buildProjectNotifications } = await import(new URL("../lib/notifications.ts", import.meta.url).href);
const { buildTrackingExcel, buildTrackingPdf } = await import(
  new URL("../lib/exports/tracking-sheet.ts", import.meta.url).href
);

async function runTests() {
  // TEST 1: Milestone turns green (completed) when all linked activities hit 100%, and overdue when past due
  const msDone = computeMilestoneStatus({
    dueDate: "2026-12-01",
    linkedActivityPcts: [100, 105],
    todayIso: "2026-12-25",
  });
  assert.equal(msDone.status, "completed");
  assert.equal(msDone.pct, 100);
  assert.equal(msDone.overdue, false);

  const msOverdue = computeMilestoneStatus({
    dueDate: "2026-12-01",
    linkedActivityPcts: [100, 40],
    todayIso: "2026-12-25",
  });
  assert.equal(msOverdue.status, "critical");
  assert.equal(msOverdue.pct, 70);
  assert.equal(msOverdue.overdue, true);
  console.log("PASS 1: Milestones turn green on 100% completion and highlight overdue past due date");

  // TEST 2: Notifications for missing DPR, overdue milestone, delayed & critical activities
  const notifs = buildProjectNotifications({
    todayIso: "2026-12-25",
    currentHourMinutes: "18:15",
    dprDeadlineTime: "17:00",
    hasSubmittedDprToday: false,
    milestones: [{ id: "m1", title: "Foundation complete", dueDate: "2026-12-01", overdue: true, pct: 70 }],
    activities: [
      { id: "a1", name: "RCC Columns", status: "critical", pct: 25 },
      { id: "a2", name: "Brick Masonry", status: "delayed", pct: 45 },
      { id: "a3", name: "Excavation", status: "completed", pct: 100 },
    ],
  });
  assert.equal(notifs.length, 4);
  assert.ok(notifs.some((n) => n.kind === "missing_dpr"));
  assert.ok(notifs.some((n) => n.kind === "overdue_milestone"));
  assert.ok(notifs.some((n) => n.kind === "critical_activity"));
  assert.ok(notifs.some((n) => n.kind === "delayed_activity"));
  console.log("PASS 2: In-app notifications detect missing DPR, overdue milestone, delayed & critical activities");

  // TEST 3 & 4: Tracking sheet Excel & PDF exports open cleanly
  const sampleRows = [
    { sno: 1, name: "Excavation", section: "Substructure", unit: "cum", boqQty: 180, done: 180, today: 0, pct: 100, rate: 850, status: "completed" },
    { sno: 2, name: "Brick masonry", section: "Superstructure", unit: "cum", boqQty: 240, done: 120, today: 15, pct: 56.25, rate: 14500, status: "delayed" },
  ];

  const xlsxBytes = buildTrackingExcel({
    projectName: "Primary School Reconstruction",
    projectCode: "PSR-12",
    exportDate: "2026-12-25",
    rows: sampleRows,
  });
  const wb = XLSX.read(xlsxBytes, { type: "array" });
  assert.equal(wb.SheetNames[0], "Progress Sheet");
  const parsedRows = XLSX.utils.sheet_to_json(wb.Sheets["Progress Sheet"], { header: 1 });
  assert.ok(parsedRows.length >= 6, "Excel sheet should include header, data rows, and total row");
  console.log(`PASS 3: Tracking sheet Excel export valid (${xlsxBytes.length} bytes, ${parsedRows.length} rows)`);

  const pdfBytes = await buildTrackingPdf({
    projectName: "Primary School Reconstruction",
    projectCode: "PSR-12",
    exportDate: "2026-12-25",
    rows: sampleRows,
  });
  const pdfDoc = await PDFDocument.load(pdfBytes);
  assert.ok(pdfDoc.getPageCount() >= 1);
  console.log(`PASS 4: Tracking sheet PDF export valid (${pdfBytes.length} bytes, ${pdfDoc.getPageCount()} page)`);

  console.log("ALL 4 B12 TESTS PASSED");
}

runTests().catch((err) => {
  console.error("B12 TEST FAILED:", err);
  process.exit(1);
});
