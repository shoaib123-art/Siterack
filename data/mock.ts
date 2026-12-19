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

export type MockDocument = {
  id: string;
  title: string;
  category: DocCategory;
  date: string;
  docNo?: string;
  revision?: string;
  type: "PDF" | "XLSX" | "JPG";
  result?: "Pass" | "Fail";
  ipcNumber?: string;
  ipcAmount?: string;
  pinned?: boolean;
  pages: { title: string; summary: string; lines: string[] }[];
};

export const documents: MockDocument[] = [
  {
    id: "d1",
    title: "IPC No. 03",
    category: "IPCs",
    date: "12 Dec 2026",
    docNo: "IPC-03",
    revision: "Rev 1",
    type: "PDF",
    ipcNumber: "IPC-03",
    ipcAmount: "Rs 3.2M",
    pages: [
      {
        title: "Interim Payment Certificate No. 03",
        summary: "Certified valuation for period ending 10 Dec 2026.",
        lines: [
          "Project: Primary School Reconstruction – Site 12, Nowshera",
          "Contractor: M/S Faisal Construction Company",
          "Gross value of work executed to date: PKR 8,400,000",
          "Less previous certified payments: PKR 5,200,000",
          "Net amount payable under IPC No. 03: PKR 3,200,000",
        ],
      },
      {
        title: "Abstract of Quantities – IPC No. 03",
        summary: "Verified site measurement summary.",
        lines: [
          "1. Excavation for foundation: 420 cum (100%)",
          "2. PCC under footing: 60 cum (100%)",
          "3. Brick masonry in walls: 240 cum (40%)",
          "4. RCC columns: 48 cum (100%)",
        ],
      },
    ],
  },
  {
    id: "d2",
    title: "Cube Test Report – Slab",
    category: "Test Reports",
    date: "10 Dec 2026",
    docNo: "TR-014",
    revision: "Rev 1",
    type: "PDF",
    result: "Pass",
    pages: [
      {
        title: "Concrete Cube Compressive Strength Test (28 Days)",
        summary: "Laboratory test report for Class-A concrete (3000 PSI).",
        lines: [
          "Sample ID: C-28-SLAB-04 | Mix ratio: 1:1.5:3",
          "Cube 1: 3,420 PSI | Cube 2: 3,380 PSI | Cube 3: 3,510 PSI",
          "Average compressive strength: 3,437 PSI (Required: 3,000 PSI)",
          "Result: PASS — conforms to project technical specifications.",
        ],
      },
    ],
  },
  {
    id: "d3",
    title: "Technical Sanction",
    category: "Technical Sanction",
    date: "02 Nov 2026",
    docNo: "TS-2026-112",
    revision: "Rev 1",
    type: "PDF",
    pages: [
      {
        title: "Technical Sanction – Package 08, Site 12",
        summary: "Approved engineering estimate and specifications.",
        lines: [
          "Sanctioned Cost: PKR 11,900,000",
          "Scope: Reconstruction of 6 classrooms and allied facilities",
          "Approved by: Chief Engineer, E&SE Department, KP",
        ],
      },
    ],
  },
  {
    id: "d4",
    title: "Letter of Acceptance",
    category: "LOA",
    date: "18 Oct 2026",
    docNo: "PMU/HCIP/5158",
    revision: "Rev 1",
    type: "PDF",
    pages: [
      {
        title: "Notification of Award of Contract",
        summary: "Official Letter of Acceptance issued by PMU KP-HCIP.",
        lines: [
          "Contract Period: 12 months from signing of agreement",
          "Defect Liability Period: 6 months from taking over certificate",
          "Mobilization: within 7 working days of contract signing",
        ],
      },
    ],
  },
  {
    id: "d-drawings",
    title: "Architectural & Structural Drawings",
    category: "Drawings",
    date: "05 Dec 2026",
    docNo: "DWG-S12-SET",
    revision: "Rev C",
    type: "PDF",
    pinned: true,
    pages: [
      {
        title: "Sheet A-01: Ground Floor Plan (6 Classrooms)",
        summary: "Issued for Construction · Revision C (24 sheets total).",
        lines: [
          "Grid A–F: 6 classrooms @ 22' × 20' clear internal dimension",
          "Verandah width: 8'-0\" along front elevation",
          "Plinth level: +2'-6\" above finished ground level",
          "Note: All dimensions in feet and inches unless noted otherwise.",
        ],
      },
      {
        title: "Sheet S-04: Column & Footing Schedule",
        summary: "Structural reinforcement details for C1 and C2 columns.",
        lines: [
          "Footing F1: 5'-6\" × 5'-6\" × 15\" thick, #4 @ 6\" c/c both ways",
          "PCC 1:4:8 lean concrete: 3\" thick under all footings",
          "Column C1: 12\" × 12\", 6-#5 vertical bars, #3 ties @ 6\" c/c",
        ],
      },
      {
        title: "Sheet S-07: Roof Slab Framing Plan",
        summary: "Reinforced concrete slab 6\" thick, 3000 PSI.",
        lines: [
          "Main reinforcement: #4 @ 6\" c/c bottom, #4 @ 8\" c/c cranked",
          "Distribution steel: #3 @ 8\" c/c",
          "Clear cover: 3/4\" slab, 1-1/2\" beams and columns",
        ],
      },
    ],
  },
  {
    id: "d-boq",
    title: "Bill of Quantities (BOQ)",
    category: "BOQ",
    date: "02 Dec 2026",
    docNo: "BOQ-S12-R2",
    revision: "Rev 2",
    type: "PDF",
    pinned: true,
    pages: [
      {
        title: "Bill of Quantities – Revision 2 (Confirmed)",
        summary: "Civil Works summary for Site 12, Nowshera.",
        lines: [
          "Item 1: Excavation for foundation – 420 cum @ Rs 850",
          "Item 2: PCC under footing (1:4:8) – 60 cum @ Rs 9,200",
          "Item 3: Brick masonry in walls (1:4) – 600 cum @ Rs 15,000",
          "Item 4: RCC columns (3000 PSI) – 48 cum @ Rs 21,000",
          "Item 5: Plaster work (1:4, 12mm) – 900 sqm @ Rs 450",
        ],
      },
    ],
  },
  {
    id: "d5",
    title: "DPR-044 – 17 Dec 2026",
    category: "Progress Reports",
    date: "17 Dec 2026",
    docNo: "DPR-044",
    revision: "Rev 1",
    type: "PDF",
    pages: [
      {
        title: "Daily Progress Report – DPR-044",
        summary: "Auto-filed on submit. Checked in 08:38 inside site geofence.",
        lines: [
          "Weather: Sunny | Site status: Working",
          "Manpower: 16 skilled, 19 unskilled",
          "Key work: Brick masonry in walls (18 cum), RCC shuttering",
        ],
      },
    ],
  },
  {
    id: "d6",
    title: "Steel Tensile Test – Batch 02",
    category: "Test Reports",
    date: "04 Dec 2026",
    docNo: "TR-012",
    revision: "Rev 1",
    type: "PDF",
    result: "Fail",
    pages: [
      {
        title: "Deformed Steel Bar Tensile Test (Grade 60)",
        summary: "Batch rejected — replacement ordered from contractor.",
        lines: [
          "Bar size: #4 (12mm) | Sample: Batch 02",
          "Yield strength: 54,200 PSI (Minimum required: 60,000 PSI)",
          "Result: FAIL — contractor instructed to remove batch from site.",
        ],
      },
    ],
  },
  {
    id: "d7",
    title: "Site Inspection Report – Masonry",
    category: "Inspection Reports",
    date: "08 Dec 2026",
    docNo: "IR-009",
    revision: "Rev 1",
    type: "PDF",
    pages: [
      {
        title: "Field Inspection Report – Classroom Block",
        summary: "Plumb, mortar mix, and curing verified on site.",
        lines: [
          "Brick quality: First class burnt clay bricks verified",
          "Mortar ratio: 1:4 cement sand checked at mixer",
          "Observation: Curing frequency to be increased on east wall",
        ],
      },
    ],
  },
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

// ---- Today's DPR initial mock data (S5.4) ----
export type MaterialTag = { name: string; status: "available" | "low" };
export type EquipmentTag = { name: string; status: "working" | "breakdown" };

export type DprActivityRow = {
  id: string;
  activityId: string;
  name: string;
  skilled: number;
  unskilled: number;
  materials: MaterialTag[];
  equipment: EquipmentTag[];
};

export const initialDprActivities: DprActivityRow[] = [
  {
    id: "dpr-r1",
    activityId: "a3",
    name: "Brick masonry in walls",
    skilled: 8,
    unskilled: 10,
    materials: [
      { name: "Bricks", status: "available" },
      { name: "Cement", status: "available" },
      { name: "Sand", status: "available" },
    ],
    equipment: [{ name: "Mixer", status: "working" }],
  },
  {
    id: "dpr-r2",
    activityId: "a2",
    name: "PCC under footing",
    skilled: 4,
    unskilled: 6,
    materials: [{ name: "Aggregate", status: "available" }],
    equipment: [{ name: "Vibrator", status: "breakdown" }],
  },
  {
    id: "dpr-r3",
    activityId: "a6",
    name: "RCC columns shuttering",
    skilled: 5,
    unskilled: 4,
    materials: [
      { name: "Timber", status: "available" },
      { name: "Steel", status: "low" },
    ],
    equipment: [],
  },
];

export type DprPhoto = {
  id: string;
  caption: string;
  activityName?: string;
  gps: string;
  takenAt: string;
};

export const initialDprPhotos: DprPhoto[] = [
  {
    id: "ph1",
    caption: "East wall brick masonry course 8",
    activityName: "Brick masonry in walls",
    gps: "34.0151° N, 71.9747° E",
    takenAt: "18 Dec 2026 · 09:15",
  },
  {
    id: "ph2",
    caption: "Column C4 shuttering alignment check",
    activityName: "RCC columns shuttering",
    gps: "34.0152° N, 71.9746° E",
    takenAt: "18 Dec 2026 · 10:02",
  },
  {
    id: "ph3",
    caption: "Concrete vibrator awaiting repair",
    activityName: "PCC under footing",
    gps: "34.0150° N, 71.9748° E",
    takenAt: "18 Dec 2026 · 10:40",
  },
];

export type DprIssue = {
  id: string;
  type: "Material" | "Labour" | "Weather" | "Drawings" | "Payment" | "Access" | "Other";
  description: string;
  owner: string;
};

export const initialDprIssues: DprIssue[] = [
  {
    id: "iss1",
    type: "Material",
    description: "Deformed steel stock is low; next delivery needed before slab pour.",
    owner: "Contractor",
  },
];

export type DprNotice = {
  id: string;
  text: string;
  reference: string;
  deadline: string;
  status: "New" | "Repeated" | "Closed";
};

export const initialDprNotices: DprNotice[] = [
  {
    id: "not1",
    text: "Replace defective concrete vibrator and maintain spare unit on site.",
    reference: "NTC-011",
    deadline: "20 Dec 2026",
    status: "Repeated",
  },
];

// ---- More tab & BOQ import mock data (S5.5 & S6) ----
export const projectInfoDetails = {
  name: project.name,
  code: "KP-HCIP-P08-S12",
  employer: "PMU KP-HCIP, E&SE Department, Govt. of KP",
  consultant: "Sunjin Engineering JV National Engineering Corp.",
  contractor: "M/S Faisal Construction Company",
  scope: "Reconstruction of 6 classrooms, washroom block, septic tank & boundary wall",
  siteAddress: "GPS Site 12, Tehsil Pabbi, District Nowshera",
  lat: "34.0151",
  lng: "71.9747",
  geofenceRadiusM: 100,
  contractValue: "122,568,644",
  budgetedCost: "119,000,000",
  startDate: "2026-09-01",
  endDate: "2027-03-30",
};

export type MockMilestone = {
  id: string;
  title: string;
  dueDate: string;
  linkedActivityIds: string[];
};

export const initialMilestones: MockMilestone[] = [
  {
    id: "m1",
    title: "Foundation & PCC complete",
    dueDate: "2026-10-25",
    linkedActivityIds: ["a1", "a2"],
  },
  {
    id: "m2",
    title: "Columns & lintel level",
    dueDate: "2026-12-10",
    linkedActivityIds: ["a3", "a4", "a6"],
  },
  {
    id: "m3",
    title: "Roof slab casting",
    dueDate: "2027-01-25",
    linkedActivityIds: ["a7", "a8"],
  },
  {
    id: "m4",
    title: "Finishing & handover",
    dueDate: "2027-03-25",
    linkedActivityIds: ["a5", "a9", "a10"],
  },
];

export type TeamMember = {
  id: string;
  name: string;
  role: "Admin / PM" | "Consultant (RE)" | "Site Inspector" | "Viewer";
  organisation: string;
  phone: string;
  duties: string;
};

export const initialTeam: TeamMember[] = [
  {
    id: "t1",
    name: "Engr. Shoaib Khan",
    role: "Admin / PM",
    organisation: "National Engineering Corp.",
    phone: "+92 300 5550101",
    duties: "Overall supervision, IPC verification, and monthly progress reports",
  },
  {
    id: "t2",
    name: "Engr. Tariq Mahmood",
    role: "Consultant (RE)",
    organisation: "National Engineering Corp.",
    phone: "+92 301 5550142",
    duties: "Daily site supervision, BOQ measurements, and DPR sign-off",
  },
  {
    id: "t3",
    name: "Bilal Ahmed",
    role: "Site Inspector",
    organisation: "National Engineering Corp.",
    phone: "+92 333 5550198",
    duties: "Material cube tests, reinforcement checks, and geotagged photos",
  },
  {
    id: "t4",
    name: "Director Infrastructure",
    role: "Viewer",
    organisation: "PMU KP-HCIP",
    phone: "+92 91 5550200",
    duties: "Read-only monitoring of progress dashboards and submitted DPRs",
  },
];

export type BoqReviewRow = {
  id: string;
  section: string;
  itemNo: string;
  description: string;
  originalUnit: string;
  unit: string;
  qty: number;
  rate: number;
  amount: number;
  doubtfulFields?: ("qty" | "rate" | "unit" | "description")[];
  sourceLine: string;
};

export const mockBoqImportSourceTotal = 20167399.55;

export const initialBoqImportRows: BoqReviewRow[] = [
  {
    id: "b1",
    section: "Earth Works",
    itemNo: "2",
    description:
      "Structural Excavation in any type of soil above water level, leveling and grading of building foundations and other structures.",
    originalUnit: "M³",
    unit: "cum",
    qty: 725,
    rate: 846.87,
    amount: 613980.75,
    sourceLine: "2 | Structural Excavation in any type of soil... | M³ | 725.00 | 846.87 | 613,980.75",
  },
  {
    id: "b2",
    section: "Earth Works",
    itemNo: "4",
    description:
      "Supply suitable approved earth from approved outside sources, including digging, loading, compacting mechanically in layers.",
    originalUnit: "M³",
    unit: "cum",
    qty: 250,
    rate: 2400,
    amount: 600000,
    sourceLine: "4 | Supply suitable approved earth from approved outside sources... | M³ | 250.00 | 2,400 | 600,000",
  },
  {
    id: "b3",
    section: "Concrete Works",
    itemNo: "6.1",
    description:
      "Providing and laying plain cement concrete PCC 1:4:8 ratio of compressive strength 1200 PSI at 28 days under foundations.",
    originalUnit: "M³",
    unit: "cum",
    qty: 51.25,
    rate: 9237.44,
    amount: 473418.8,
    doubtfulFields: ["qty"],
    sourceLine: "6.1 | Under Foundations (PCC 1:4:8) | M³ | 51.25 | 9,237.44 | 473,409.91",
  },
  {
    id: "b4",
    section: "Concrete Works",
    itemNo: "8",
    description:
      "Providing and laying Reinforced Cement Concrete 1:1.5:3 with a compressive strength of 3000 PSI at 28 days including vibration and curing.",
    originalUnit: "M³",
    unit: "cum",
    qty: 880,
    rate: 21000,
    amount: 18480000,
    doubtfulFields: ["rate"],
    sourceLine: "8 | Providing and laying RCC 1:1.5:3 (3000 PSI)... | M³ | 880.00 | 21,000.00 | 18,480,000.00",
  },
];

// ---- Desktop Web Dashboard mock data (SPEC S13) ----
export type PortfolioProject = {
  id: string;
  name: string;
  code: string;
  district: string;
  sitesCount: number;
  progressPct: number;
  plannedPct: number;
  status: Status;
  lastDprDate: string;
  dprsToday: number;
  dprsExpected: number;
  openNotices: number;
  mapX: number; // % position on site map
  mapY: number;
};

export const portfolioProjects: PortfolioProject[] = [
  {
    id: "p1",
    name: "Primary School Reconstruction · Site 12",
    code: "KP-HCIP-P08-S12",
    district: "Nowshera",
    sitesCount: 10,
    progressPct: Math.round(summary.overallPct * 10) / 10,
    plannedPct: 74,
    status: "delayed",
    lastDprDate: "18 Dec 2026",
    dprsToday: 8,
    dprsExpected: 10,
    openNotices: 2,
    mapX: 34,
    mapY: 36,
  },
  {
    id: "p2",
    name: "Upgradation of 05 Primary Schools · Pkg 10",
    code: "KP-HCIP-P10",
    district: "Peshawar",
    sitesCount: 5,
    progressPct: 78.4,
    plannedPct: 75,
    status: "in_progress",
    lastDprDate: "18 Dec 2026",
    dprsToday: 5,
    dprsExpected: 5,
    openNotices: 0,
    mapX: 18,
    mapY: 56,
  },
  {
    id: "p3",
    name: "24 Additional Classrooms · Pkg 07",
    code: "KP-HCIP-P07",
    district: "Nowshera",
    sitesCount: 9,
    progressPct: 31.2,
    plannedPct: 60,
    status: "critical",
    lastDprDate: "16 Dec 2026",
    dprsToday: 5,
    dprsExpected: 9,
    openNotices: 4,
    mapX: 42,
    mapY: 66,
  },
  {
    id: "p4",
    name: "5 P2M Schools & 01 ACR · Pkg 16",
    code: "KP-HCIP-P16",
    district: "Nowshera",
    sitesCount: 6,
    progressPct: 92.5,
    plannedPct: 88,
    status: "completed",
    lastDprDate: "18 Dec 2026",
    dprsToday: 6,
    dprsExpected: 6,
    openNotices: 0,
    mapX: 24,
    mapY: 26,
  },
];

export const monthlyPortfolioTrend = [
  { month: "Jan", pct: 18 },
  { month: "Feb", pct: 24 },
  { month: "Mar", pct: 31 },
  { month: "Apr", pct: 38 },
  { month: "May", pct: 46 },
  { month: "Jun", pct: 52 },
  { month: "Jul", pct: 61 },
  { month: "Aug", pct: 58 },
  { month: "Sep", pct: 64 },
  { month: "Oct", pct: 68 },
  { month: "Nov", pct: 71 },
  { month: "Dec", pct: 61 },
];

export type DprReportRecord = {
  id: string;
  reportNo: string;
  date: string;
  project: string;
  site: string;
  district: string;
  author: string;
  checkin: "Inside geofence" | "Away from site";
  siteStatus: "Working" | "Partly working" | "Stopped";
  skilled: number;
  unskilled: number;
  docId: string;
};

export const dprReportsList: DprReportRecord[] = [
  {
    id: "dr1",
    reportNo: "DPR-045",
    date: "18 Dec 2026",
    project: "Primary School Reconstruction",
    site: "Site 12 · Pabbi",
    district: "Nowshera",
    author: "Engr. Tariq Mahmood",
    checkin: "Inside geofence",
    siteStatus: "Working",
    skilled: 17,
    unskilled: 20,
    docId: "d5",
  },
  {
    id: "dr2",
    reportNo: "DPR-044",
    date: "17 Dec 2026",
    project: "Primary School Reconstruction",
    site: "Site 12 · Pabbi",
    district: "Nowshera",
    author: "Engr. Tariq Mahmood",
    checkin: "Inside geofence",
    siteStatus: "Working",
    skilled: 16,
    unskilled: 19,
    docId: "d5",
  },
  {
    id: "dr3",
    reportNo: "DPR-039",
    date: "18 Dec 2026",
    project: "Upgradation of 05 Primary Schools",
    site: "GPS Hayatabad",
    district: "Peshawar",
    author: "Bilal Ahmed",
    checkin: "Inside geofence",
    siteStatus: "Working",
    skilled: 14,
    unskilled: 18,
    docId: "d5",
  },
  {
    id: "dr4",
    reportNo: "DPR-028",
    date: "18 Dec 2026",
    project: "24 Additional Classrooms · Pkg 07",
    site: "GGPS Akora Khattak",
    district: "Nowshera",
    author: "Engr. Kamran Ali",
    checkin: "Away from site",
    siteStatus: "Partly working",
    skilled: 6,
    unskilled: 9,
    docId: "d5",
  },
  {
    id: "dr5",
    reportNo: "DPR-061",
    date: "18 Dec 2026",
    project: "5 P2M Schools & 01 ACR · Pkg 16",
    site: "GGPS WAPDA Colony",
    district: "Nowshera",
    author: "Engr. Shoaib Khan",
    checkin: "Inside geofence",
    siteStatus: "Working",
    skilled: 22,
    unskilled: 28,
    docId: "d5",
  },
];

export const missingDprSites = [
  { id: "ms1", site: "Site 09 · Risalpur", project: "Primary School Reconstruction", inspector: "Bilal Ahmed", lastDpr: "16 Dec 2026" },
  { id: "ms2", site: "GPS Jehangira", project: "24 Additional Classrooms · Pkg 07", inspector: "Engr. Kamran Ali", lastDpr: "15 Dec 2026" },
  { id: "ms3", site: "GGPS Taru Jabba", project: "24 Additional Classrooms · Pkg 07", inspector: "Engr. Kamran Ali", lastDpr: "16 Dec 2026" },
];
