// Status and progress rules – docs/SPEC.md S4 and S5.3

export type Status =
  | "not_started"
  | "in_progress"
  | "delayed"
  | "critical"
  | "on_hold"
  | "completed";

export const STATUS_LABEL: Record<Status, string> = {
  not_started: "Not started",
  in_progress: "In progress",
  delayed: "Delayed",
  critical: "Critical",
  on_hold: "On hold",
  completed: "Completed",
};

// Admin-changeable thresholds (percentage points behind plan)
export const DEFAULT_THRESHOLDS = { delayed: 10, critical: 20 };

/** (Done to date + Today measured) / BOQ qty, as a percentage (not capped). */
export function percentDone(done: number, today: number, boqQty: number): number {
  if (boqQty <= 0) return 0;
  return ((done + today) / boqQty) * 100;
}

/** Straight-line planned % between start and finish dates (ISO yyyy-mm-dd). */
export function plannedPercent(start: string, finish: string, todayIso: string): number {
  const s = Date.parse(start);
  const f = Date.parse(finish);
  const t = Date.parse(todayIso);
  if (t <= s) return 0;
  if (t >= f) return 100;
  return ((t - s) / (f - s)) * 100;
}

export function activityStatus(input: {
  pct: number;
  plannedPct: number;
  finish: string;
  todayIso: string;
  onHold?: boolean;
  thresholds?: { delayed: number; critical: number };
}): Status {
  const { pct, plannedPct, finish, todayIso, onHold, thresholds = DEFAULT_THRESHOLDS } = input;
  if (onHold) return "on_hold";
  if (pct >= 100) return "completed";
  if (pct <= 0) return "not_started";
  const behind = plannedPct - pct;
  const pastFinish = Date.parse(todayIso) > Date.parse(finish);
  if (behind >= thresholds.critical || pastFinish) return "critical";
  if (behind >= thresholds.delayed) return "delayed";
  return "in_progress";
}

/** Hex colours for charts (same as the chip colours in S4). */
export const STATUS_COLOR: Record<Status, string> = {
  not_started: "#e4dad0",
  in_progress: "#cfe0fa",
  delayed: "#ffd27a",
  critical: "#ffc9b8",
  on_hold: "#dcd0f5",
  completed: "#cbebd6",
};
