import type { Status } from "./status";

export interface MilestoneCalcResult {
  pct: number;
  status: Status;
  overdue: boolean;
}

/**
 * Automatically compute milestone status from its linked activities (SPEC S5.5 & B12).
 * - All linked activities complete (avg >= 100%) -> "completed" (green), never overdue.
 * - Past dueDate and < 100% -> "critical" with overdue = true.
 * - Otherwise avg > 0 -> "in_progress", else "not_started".
 */
export function computeMilestoneStatus(input: {
  dueDate: string;
  linkedActivityPcts: number[];
  todayIso: string;
}): MilestoneCalcResult {
  const { dueDate, linkedActivityPcts, todayIso } = input;
  const pastDue = Boolean(dueDate) && Date.parse(todayIso) > Date.parse(dueDate);

  if (linkedActivityPcts.length === 0) {
    return {
      pct: 0,
      status: pastDue ? "critical" : "not_started",
      overdue: pastDue,
    };
  }

  const avg =
    linkedActivityPcts.reduce((sum, p) => sum + Math.min(100, Math.max(0, p)), 0) /
    linkedActivityPcts.length;
  const rounded = Number(avg.toFixed(1));

  if (rounded >= 100) {
    return { pct: 100, status: "completed", overdue: false };
  }
  if (pastDue) {
    return { pct: rounded, status: "critical", overdue: true };
  }
  return {
    pct: rounded,
    status: rounded > 0 ? "in_progress" : "not_started",
    overdue: false,
  };
}
