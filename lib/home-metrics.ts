import { activityStatus, percentDone, plannedPercent, type Status } from "./status";

export interface MetricActivity {
  id: string;
  name: string;
  section: string;
  boqQty: number;
  rate: number;
  plannedStart: string;
  plannedFinish: string;
  onHold?: boolean;
}

export interface MetricProgressEntry {
  activityId: string;
  entryDate: string; // yyyy-mm-dd
  qty: number;
}

export interface HomeMetrics {
  overallPct: number;
  plannedOverallPct: number;
  behindDays: number;
  completed: number;
  delayed: number;
  remaining: number;
  statusCounts: Record<Status, number>;
  sections: { name: string; pct: number }[];
  weeklyProgress: { week: string; pct: number }[];
}

function addDaysIso(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

export function computeHomeMetrics(input: {
  activities: MetricActivity[];
  entries: MetricProgressEntry[];
  projectStart?: string | null;
  projectEnd?: string | null;
  todayIso: string;
  thresholds?: { delayed: number; critical: number };
}): HomeMetrics {
  const { activities, entries, projectStart, projectEnd, todayIso, thresholds } = input;

  const doneByAct = new Map<string, number>();
  for (const e of entries) {
    doneByAct.set(e.activityId, Number(((doneByAct.get(e.activityId) ?? 0) + Number(e.qty || 0)).toFixed(3)));
  }

  const statusCounts: Record<Status, number> = {
    not_started: 0,
    in_progress: 0,
    delayed: 0,
    critical: 0,
    on_hold: 0,
    completed: 0,
  };

  let totalAmount = 0;
  let earnedAmount = 0;
  let plannedEarnedAmount = 0;

  const sectionMap = new Map<string, { amount: number; earned: number }>();

  for (const a of activities) {
    const done = doneByAct.get(a.id) ?? 0;
    const boqQty = Number(a.boqQty || 0);
    const rate = Number(a.rate || 0);
    const amount = boqQty * rate;
    const pct = percentDone(done, 0, boqQty);
    const pPct = plannedPercent(a.plannedStart || todayIso, a.plannedFinish || todayIso, todayIso);
    const st = activityStatus({
      pct,
      plannedPct: pPct,
      finish: a.plannedFinish || todayIso,
      todayIso,
      onHold: a.onHold,
      thresholds,
    });

    statusCounts[st] += 1;

    // Weight by BOQ amount (S5.3); if rate/qty is 0 fall back to unit weight 1
    const weight = amount > 0 ? amount : 1;
    const cappedPct = Math.min(100, Math.max(0, pct));
    totalAmount += weight;
    earnedAmount += (cappedPct / 100) * weight;
    plannedEarnedAmount += (pPct / 100) * weight;

    const sec = sectionMap.get(a.section || "General") ?? { amount: 0, earned: 0 };
    sec.amount += weight;
    sec.earned += (cappedPct / 100) * weight;
    sectionMap.set(a.section || "General", sec);
  }

  const overallPct = totalAmount > 0 ? Number(((earnedAmount / totalAmount) * 100).toFixed(1)) : 0;
  const plannedOverallPct =
    totalAmount > 0 ? Number(((plannedEarnedAmount / totalAmount) * 100).toFixed(1)) : 0;

  // Estimate days behind plan based on project duration and % gap
  let behindDays = 0;
  if (plannedOverallPct > overallPct && projectStart && projectEnd) {
    const totalDays = Math.max(
      1,
      Math.round((Date.parse(projectEnd) - Date.parse(projectStart)) / 86_400_000),
    );
    behindDays = Math.max(0, Math.round(((plannedOverallPct - overallPct) / 100) * totalDays));
  }

  const sections = [...sectionMap.entries()].map(([name, v]) => ({
    name,
    pct: v.amount > 0 ? Number(((v.earned / v.amount) * 100).toFixed(1)) : 0,
  }));

  // Build 6 weekly checkpoints ending on todayIso
  const weeklyProgress: { week: string; pct: number }[] = [];
  for (let w = 5; w >= 0; w--) {
    const cutoff = addDaysIso(todayIso, -w * 7);
    const doneUpTo = new Map<string, number>();
    for (const e of entries) {
      if (e.entryDate <= cutoff) {
        doneUpTo.set(e.activityId, (doneUpTo.get(e.activityId) ?? 0) + Number(e.qty || 0));
      }
    }
    let wEarned = 0;
    for (const a of activities) {
      const boqQty = Number(a.boqQty || 0);
      const weight = boqQty * Number(a.rate || 0) > 0 ? boqQty * Number(a.rate || 0) : 1;
      const done = doneUpTo.get(a.id) ?? 0;
      const pct = Math.min(100, Math.max(0, percentDone(done, 0, boqQty)));
      wEarned += (pct / 100) * weight;
    }
    const weekPct = totalAmount > 0 ? Number(((wEarned / totalAmount) * 100).toFixed(1)) : 0;
    weeklyProgress.push({
      week: w === 0 ? "Now" : `W-${w}`,
      pct: weekPct,
    });
  }

  const completed = statusCounts.completed;
  const delayed = statusCounts.delayed + statusCounts.critical;
  const remaining = Math.max(0, activities.length - completed);

  return {
    overallPct,
    plannedOverallPct,
    behindDays,
    completed,
    delayed,
    remaining,
    statusCounts,
    sections,
    weeklyProgress,
  };
}
