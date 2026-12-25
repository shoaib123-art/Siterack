import type { Status } from "./status";

export type NotificationKind = "missing_dpr" | "overdue_milestone" | "delayed_activity" | "critical_activity";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  severity: "critical" | "warning";
  title: string;
  detail: string;
  href: string;
}

export function buildProjectNotifications(input: {
  todayIso: string;
  currentHourMinutes: string; // "HH:MM"
  dprDeadlineTime: string; // "HH:MM", default "17:00"
  hasSubmittedDprToday: boolean;
  milestones: { id: string; title: string; dueDate: string; overdue: boolean; pct: number }[];
  activities: { id: string; name: string; status: Status; pct: number }[];
}): AppNotification[] {
  const list: AppNotification[] = [];

  // 1. Missing DPR by set deadline time
  if (!input.hasSubmittedDprToday && input.currentHourMinutes >= input.dprDeadlineTime) {
    list.push({
      id: `missing-dpr-${input.todayIso}`,
      kind: "missing_dpr",
      severity: "critical",
      title: "Today’s DPR not submitted yet",
      detail: `Past the ${input.dprDeadlineTime} deadline for ${input.todayIso}. Tap to complete Today’s DPR.`,
      href: "/dpr",
    });
  }

  // 2. Overdue milestones
  for (const m of input.milestones) {
    if (m.overdue) {
      list.push({
        id: `ms-overdue-${m.id}`,
        kind: "overdue_milestone",
        severity: "critical",
        title: `Overdue milestone: ${m.title}`,
        detail: `Due ${m.dueDate} · currently ${m.pct.toFixed(0)}% complete.`,
        href: "/more",
      });
    }
  }

  // 3. Critical & Delayed activities
  for (const a of input.activities) {
    if (a.status === "critical") {
      list.push({
        id: `act-crit-${a.id}`,
        kind: "critical_activity",
        severity: "critical",
        title: `Critical delay: ${a.name}`,
        detail: `Currently ${a.pct.toFixed(1)}% done — more than 20 points behind plan or past finish date.`,
        href: "/progress",
      });
    } else if (a.status === "delayed") {
      list.push({
        id: `act-del-${a.id}`,
        kind: "delayed_activity",
        severity: "warning",
        title: `Delayed activity: ${a.name}`,
        detail: `Currently ${a.pct.toFixed(1)}% done — behind planned schedule.`,
        href: "/progress",
      });
    }
  }

  return list;
}
