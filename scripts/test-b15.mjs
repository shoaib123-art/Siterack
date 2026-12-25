import assert from "node:assert/strict";
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !specifier.endsWith(".ts") && !specifier.endsWith(".mjs")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { buildProjectNotifications } = await import(new URL("../lib/notifications.ts", import.meta.url).href);
const { cleanUpDprText, generateDailyManagerSummary } = await import(
  new URL("../lib/ai/dpr-assistant.ts", import.meta.url).href
);

async function runTests() {
  // TEST 1: Missing DPR at deadline creates notification; user switch disables it
  const alertsOn = buildProjectNotifications({
    todayIso: "2026-12-25",
    currentHourMinutes: "17:05",
    dprDeadlineTime: "17:00",
    hasSubmittedDprToday: false,
    milestones: [],
    activities: [],
    openNotices: [{ id: "n1", reference: "NTC-014", text: "Provide cube test report", deadline: "2026-12-25" }],
    recentDocs: [{ id: "d1", title: "Drawing Rev 3", revision: "Rev 3", category: "Drawings" }],
  });
  assert.ok(alertsOn.some((n) => n.kind === "missing_dpr"), "Missing DPR past deadline should alert");
  assert.ok(alertsOn.some((n) => n.kind === "notice_alert"), "Notice deadline reached should alert");
  assert.ok(alertsOn.some((n) => n.kind === "doc_revision"), "New doc revision should alert");

  const alertsMuted = buildProjectNotifications({
    todayIso: "2026-12-25",
    currentHourMinutes: "17:05",
    dprDeadlineTime: "17:00",
    hasSubmittedDprToday: false,
    milestones: [],
    activities: [],
    prefs: { missing_dpr: false },
  });
  assert.equal(alertsMuted.some((n) => n.kind === "missing_dpr"), false, "Muted missing_dpr should be filtered out");
  console.log("PASS 1: All S15 notification types & per-user switches work");

  // TEST 2: AI text clean-up preserves numbers and rejects any provider that changes a number
  const cleanOk = await cleanUpDprText("  poured 12.5 cum concrete for column C5  ");
  assert.equal(cleanOk.numbersPreserved, true);
  assert.ok(cleanOk.draftText.includes("12.5") && cleanOk.draftText.includes("5"));

  const rejectedBadNumber = await cleanUpDprText(
    "poured 12.5 cum concrete for column C5",
    async () => "Poured 15.0 cum concrete for column C5.", // simulated rogue AI changing 12.5 -> 15.0
  );
  assert.ok(rejectedBadNumber.provider.includes("rejected-number-change"));
  assert.ok(rejectedBadNumber.draftText.includes("12.5"), "Original number 12.5 must be preserved");
  console.log("PASS 2: AI DPR clean-up preserves all numbers and rejects silent number edits");

  // TEST 3: AI Daily Manager Summary works when enabled and returns null when switched off
  const summaryInput = {
    projectName: "Primary School Reconstruction",
    dateIso: "2026-12-25",
    overallPct: 48.5,
    dprsSubmitted: 2,
    dprsExpected: 3,
    awayFromSiteCount: 1,
    totalSkilled: 22,
    totalUnskilled: 30,
    openNoticesCount: 2,
    criticalActivitiesCount: 1,
  };
  const onRes = await generateDailyManagerSummary(summaryInput, true);
  assert.ok(onRes && onRes.summary.includes("48.5%"));

  const offRes = await generateDailyManagerSummary(summaryInput, false);
  assert.equal(offRes, null, "Turning AI off must remove the daily summary");
  console.log("PASS 3: Daily manager summary appears when AI is on and disappears when AI is off");

  console.log("ALL 3 B15 TESTS PASSED");
}

runTests().catch((err) => {
  console.error("B15 TEST FAILED:", err);
  process.exit(1);
});
