import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Allow extensionless relative TS imports in Node 24 test runner
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith(".") && !specifier.endsWith(".ts") && !specifier.endsWith(".mjs")) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const modUrl = new URL("../lib/home-metrics.ts", import.meta.url);
const { computeHomeMetrics } = await import(modUrl.href);

const activities = [
  {
    id: "a1",
    name: "Excavation",
    section: "Substructure",
    boqQty: 100,
    rate: 1000, // weight = 100,000
    plannedStart: "2026-10-01",
    plannedFinish: "2026-11-01",
  },
  {
    id: "a2",
    name: "Brick masonry",
    section: "Superstructure",
    boqQty: 200,
    rate: 1500, // weight = 300,000
    plannedStart: "2026-11-01",
    plannedFinish: "2027-01-31",
  },
];

// Initial: a1 is 100% done (100k earned), a2 is 0% done -> overall = 100k / 400k = 25.0%
const m1 = computeHomeMetrics({
  activities,
  entries: [{ activityId: "a1", entryDate: "2026-10-20", qty: 100 }],
  projectStart: "2026-10-01",
  projectEnd: "2027-01-31",
  todayIso: "2026-12-25",
});

assert.equal(m1.overallPct, 25.0, `Expected 25.0%, got ${m1.overallPct}`);
assert.equal(m1.completed, 1);
assert.equal(m1.remaining, 1);
assert.equal(m1.sections.find((s) => s.name === "Substructure")?.pct, 100);
assert.equal(m1.sections.find((s) => s.name === "Superstructure")?.pct, 0);
assert.equal(m1.weeklyProgress.length, 6);
assert.equal(m1.weeklyProgress[5].pct, 25.0);
console.log("PASS 1: Initial Home metrics match BOQ-weighted tracking sheet (25.0%)");

// After typing +100 qty on a2 (50% of 300k = 150k) -> overall = 250k / 400k = 62.5%
const m2 = computeHomeMetrics({
  activities,
  entries: [
    { activityId: "a1", entryDate: "2026-10-20", qty: 100 },
    { activityId: "a2", entryDate: "2026-12-25", qty: 100 },
  ],
  projectStart: "2026-10-01",
  projectEnd: "2027-01-31",
  todayIso: "2026-12-25",
});

assert.equal(m2.overallPct, 62.5, `Expected 62.5%, got ${m2.overallPct}`);
assert.equal(m2.sections.find((s) => s.name === "Superstructure")?.pct, 50.0);
assert.equal(m2.weeklyProgress[5].pct, 62.5);
assert.equal(m2.weeklyProgress[4].pct, 25.0, "Previous week should still show 25.0%");
console.log("PASS 2: Typing a quantity updates overall %, section bar, and weekly line (62.5%)");
console.log("ALL 2 HOME METRICS TESTS PASSED");
