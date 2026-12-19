// The single mock data file for Phase 1 (fake data only, no database).

import { activityStatus, percentDone, plannedPercent, type Status } from "@/lib/status";

export const TODAY = "2026-12-18";

export const project = {
  name: "Primary School Reconstruction",
  site: "Site 12",
  district: "Nowshera",
  scope: "Rebuild 6 classrooms",
  end: "2026/03/30",
  behindDays: 12,
  reportNo: "DPR-045",
  reportDate: "18 Dec 2026",
  user: { initials: "RE", name: "Resident Engineer" },
};

export const documentCategories = [
  "Drawings",
  "BOQ",
  "LOA",
  "Administrative Approval",
  "Technical Sanction",
  "PC-I",
  "IPCs",
  "Progress Reports",
  "Test Reports",
  "Inspection Reports",
  "Other",
] as const;
export type DocCategory = (typeof documentCategories)[number];

export const documents: {
  id: string;
  title: string;
  category: DocCategory;
  date: string;
  type: "PDF";
  result?: "Pass" | "Fail";
}[] = [
  { id: "d1", title: "IPC No. 03", category: "IPCs", date: "12 Dec 2026", type: "PDF" },
  { id: "d2", title: "Cube Test Report – Slab", category: "Test Reports", date: "10 Dec 2026", type: "PDF", result: "Pass" },
  { id: "d3", title: "Technical Sanction", category: "Technical Sanction", date: "02 Nov 2026", type: "PDF" },
  { id: "d4", title: "Letter of Acceptance", category: "LOA", date: "18 Oct 2026", type: "PDF" },
];

export const pinned = {
  drawings: { sheets: 24, latestRev: "C" },
  boq: { revision: 2, status: "confirmed" },
};

type Row = {
  name: string;
  unit: string;
  boqQty: number;
  done: number;
  rate: number;
  section: string;
  start: string;
  finish: string;
  onHold?: boolean;
};

// name, unit, BOQ qty, done to date, rate (Rs), section, planned start, planned finish
const rows: Row[] = [
  { name: "Excavation for foundation", unit: "cum", boqQty: 420, done: 420, rate: 850, section: "Earthwork", start: "2026-09-01", finish: "2026-10-05" },
  { name: "PCC under footing", unit: "cum", boqQty: 60, done: 60, rate: 9200, section: "Foundation", start: "2026-09-15", finish: "2026-10-20" },
  { name: "Brick masonry in walls", unit: "cum", boqQty: 600, done: 240, rate: 15000, section: "Superstructure", start: "2026-10-10", finish: "2027-01-15" },
  { name: "RCC columns", unit: "cum", boqQty: 48, done: 48, rate: 21000, section: "Superstructure", start: "2026-10-01", finish: "2026-12-10" },
  { name: "Plaster work", unit: "sqm", boqQty: 900, done: 0, rate: 450, section: "Finishing", start: "2026-12-01", finish: "2027-02-28" },
  { name: "RCC columns shuttering", unit: "sqm", boqQty: 320, done: 150, rate: 1150, section: "Superstructure", start: "2026-10-01", finish: "2026-12-30" },
  { name: "Reinforcement steel", unit: "kg", boqQty: 18000, done: 9000, rate: 330, section: "Superstructure", start: "2026-10-01", finish: "2027-01-10" },
  { name: "RCC slab", unit: "cum", boqQty: 140, done: 30, rate: 21000, section: "Superstructure", start: "2026-11-05", finish: "2027-01-20" },
  { name: "Flooring tiles", unit: "sqm", boqQty: 520, done: 0, rate: 2500, section: "Finishing", start: "2027-01-10", finish: "2027-03-05" },
  { name: "Doors and windows", unit: "nos", boqQty: 36, done: 0, rate: 38000, section: "Finishing", start: "2027-01-20", finish: "2027-03-15" },
  { name: "Boundary wall", unit: "rft", boqQty: 400, done: 250, rate: 5200, section: "External works", start: "2026-10-15", finish: "2026-12-25" },
  { name: "Septic tank", unit: "nos", boqQty: 2, done: 1, rate: 280000, section: "External works", start: "2026-11-01", finish: "2027-01-05" },
];

export type Activity = Row & {
  id: string;
  sno: number;
  today: number;
  pct: number;
  plannedPct: number;
  status: Status;
};

export const activities: Activity[] = rows.map((r, i) => {
  const pct = percentDone(r.done, 0, r.boqQty);
  const plannedPct = plannedPercent(r.start, r.finish, TODAY);
  return {
    ...r,
    id: `a${i + 1}`,
    sno: i + 1,
    today: 0,
    pct,
    plannedPct,
    status: activityStatus({ pct, plannedPct, finish: r.finish, todayIso: TODAY, onHold: r.onHold }),
  };
});

// ---- Numbers worked out from the activity list (never typed by hand) ----
const totalAmount = activities.reduce((s, a) => s + a.boqQty * a.rate, 0);
const earned = activities.reduce((s, a) => s + Math.min(a.done, a.boqQty) * a.rate, 0);

export const summary = {
  overallPct: (earned / totalAmount) * 100,
  earnedRs: earned,
  totalRs: totalAmount,
  completed: activities.filter((a) => a.status === "completed").length,
  delayed: activities.filter((a) => a.status === "delayed" || a.status === "critical").length,
  remaining: activities.filter((a) => a.status !== "completed").length,
  plannedOverallPct: 74,
};

export const statusCounts: Record<Status, number> = {
  not_started: activities.filter((a) => a.status === "not_started").length,
  in_progress: activities.filter((a) => a.status === "in_progress").length,
  delayed: activities.filter((a) => a.status === "delayed").length,
  critical: activities.filter((a) => a.status === "critical").length,
  on_hold: activities.filter((a) => a.status === "on_hold").length,
  completed: activities.filter((a) => a.status === "completed").length,
};

// ---- Home screen extras (S5.1 below the fold) ----
export const weeklyProgress = [
  { week: "W44", pct: 21 },
  { week: "W45", pct: 27 },
  { week: "W46", pct: 31 },
  { week: "W47", pct: 36 },
  { week: "W48", pct: 39 },
  { week: "W49", pct: Math.round(summary.overallPct) },
];

export const lastUpdates: { id: string; text: string; by: string; when: string }[] = [
  { id: "u1", text: "DPR-044 submitted", by: "RE", when: "Yesterday, 5:12 pm" },
  { id: "u2", text: "Brick masonry in walls: 18 cum measured", by: "RE", when: "Yesterday, 4:40 pm" },
  { id: "u3", text: "IPC No. 03 uploaded", by: "PM", when: "12 Dec, 11:05 am" },
  { id: "u4", text: "Cube Test Report – Slab: Pass", by: "RE", when: "10 Dec, 2:30 pm" },
  { id: "u5", text: "BOQ Revision 2 confirmed", by: "PM", when: "02 Dec, 9:15 am" },
];
