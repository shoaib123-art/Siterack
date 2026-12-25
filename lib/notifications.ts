import type { Status } from "./status";

export type NotificationKind =
  | "missing_dpr"
  | "dpr_submitted"
  | "dpr_away"
  | "overdue_milestone"
  | "delayed_activity"
  | "critical_activity"
  | "notice_alert"
  | "doc_revision";

export interface NotificationPrefs {
  missing_dpr: boolean;
  dpr_submitted: boolean;
  dpr_away: boolean;
  overdue_milestone: boolean;
  delayed_activity: boolean;
  notice_alert: boolean;
  doc_revision: boolean;
  channels: {
    in_app: boolean;
    email: boolean;
    push: boolean;
  };
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefs = {
  missing_dpr: true,
  dpr_submitted: true,
  dpr_away: true,
  overdue_milestone: true,
  delayed_activity: true,
  notice_alert: true,
  doc_revision: true,
  channels: { in_app: true, email: true, push: false },
};

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  severity: "critical" | "warning" | "info";
  title: string;
  detail: string;
  href: string;
}

export function buildProjectNotifications(input: {
  todayIso: string;
  currentHourMinutes: string; // "HH:MM"
  dprDeadlineTime: string; // "HH:MM", default "17:00"
  hasSubmittedDprToday: boolean;
  submittedDprsToday?: { id: string; reportNo: string; awayFromSite: boolean }[];
  milestones: { id: string; title: string; dueDate: string; overdue: boolean; pct: number }[];
  activities: { id: string; name: string; status: Status; pct: number }[];
  openNotices?: { id: string; reference: string; text: string; deadline?: string | null }[];
  recentDocs?: { id: string; title: string; revision: string; category: string }[];
  prefs?: Partial<NotificationPrefs>;
}): AppNotification[] {
  const p: NotificationPrefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(input.prefs ?? {}) };
  if (p.channels && p.channels.in_app === false) return [];

  const list: AppNotification[] = [];

  // 1. Missing DPR by set deadline time
  if (p.missing_dpr && !input.hasSubmittedDprToday && input.currentHourMinutes >= input.dprDeadlineTime) {
    list.push({
      id: `missing-dpr-${input.todayIso}`,
      kind: "missing_dpr",
      severity: "critical",
      title: "Today’s DPR not submitted yet",
      detail: `Past the ${input.dprDeadlineTime} deadline for ${input.todayIso}. Tap to complete Today’s DPR.`,
      href: "/dpr",
    });
  }

  // 2 & 3. DPR submitted & DPR submitted away from site
  for (const d of input.submittedDprsToday ?? []) {
    if (d.awayFromSite && p.dpr_away) {
      list.push({
        id: `dpr-away-${d.id}`,
        kind: "dpr_away",
        severity: "critical",
        title: `${d.reportNo} submitted away from site`,
        detail: "Inspector checked in outside the site geofence.",
        href: "/dpr-reports",
      });
    } else if (!d.awayFromSite && p.dpr_submitted) {
      list.push({
        id: `dpr-sub-${d.id}`,
        kind: "dpr_submitted",
        severity: "info",
        title: `${d.reportNo} submitted`,
        detail: "Today’s Daily Progress Report is filed in Progress Reports.",
        href: "/dpr-reports",
      });
    }
  }

  // 4. Overdue milestones
  if (p.overdue_milestone) {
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
  }

  // 5. Critical & Delayed activities
  if (p.delayed_activity) {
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
  }

  // 6. New notice to contractor or deadline reached
  if (p.notice_alert) {
    for (const n of input.openNotices ?? []) {
      const dueReached = n.deadline && n.deadline <= input.todayIso;
      list.push({
        id: `notice-${n.id}`,
        kind: "notice_alert",
        severity: dueReached ? "critical" : "warning",
        title: dueReached
          ? `Notice deadline reached: ${n.reference}`
          : `Open notice to contractor: ${n.reference}`,
        detail: n.text.slice(0, 120),
        href: "/dpr",
      });
    }
  }

  // 7. New document revision uploaded
  if (p.doc_revision) {
    for (const doc of input.recentDocs ?? []) {
      list.push({
        id: `doc-${doc.id}`,
        kind: "doc_revision",
        severity: "info",
        title: `New ${doc.category} revision (${doc.revision})`,
        detail: doc.title,
        href: `/project-data/${doc.id}`,
      });
    }
  }

  return list;
}
