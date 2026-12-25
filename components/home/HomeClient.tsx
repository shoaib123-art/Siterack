"use client";

import { AlertTriangle, Bell, CalendarDays, ClipboardList, FileText, Ruler } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import DonutChart from "@/components/home/DonutChart";
import LastUpdates from "@/components/home/LastUpdates";
import SectionBars from "@/components/home/SectionBars";
import WeeklyLine from "@/components/home/WeeklyLine";
import { useProject } from "@/components/providers/ProjectProvider";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import HatchedProgressBar from "@/components/ui/HatchedProgressBar";
import IconTile from "@/components/ui/IconTile";
import KpiTile from "@/components/ui/KpiTile";
import Logo from "@/components/ui/Logo";
import {
  activities as mockActivities,
  lastUpdates as mockLastUpdates,
  pinned as mockPinned,
  project as mockProject,
  statusCounts as mockStatusCounts,
  summary as mockSummary,
  weeklyProgress as mockWeeklyProgress,
} from "@/data/mock";
import type { AppNotification } from "@/lib/notifications";
import type { Status } from "@/lib/status";

function mockSectionProgress() {
  const map = new Map<string, { amount: number; earned: number }>();
  for (const a of mockActivities) {
    const cur = map.get(a.section) ?? { amount: 0, earned: 0 };
    cur.amount += a.boqQty * a.rate;
    cur.earned += Math.min(a.done, a.boqQty) * a.rate;
    map.set(a.section, cur);
  }
  return [...map.entries()].map(([name, v]) => ({
    name,
    pct: v.amount > 0 ? (v.earned / v.amount) * 100 : 0,
  }));
}

function SectionTitle({ title, href }: { title: string; href?: string }) {
  return (
    <div className="mb-3 mt-7 flex items-baseline justify-between px-1">
      <h2 className="text-[22px] font-bold">{title}</h2>
      {href && (
        <Link href={href} className="flex min-h-12 items-center text-[16px] text-muted">
          See all
        </Link>
      )}
    </div>
  );
}

interface HomeDataState {
  projectName: string;
  siteName: string;
  endDate: string;
  userName: string;
  userInitials: string;
  activityCount: number;
  overallPct: number;
  plannedOverallPct: number;
  behindDays: number;
  completed: number;
  delayed: number;
  remaining: number;
  statusCounts: Record<Status, number>;
  sections: { name: string; pct: number }[];
  weeklyProgress: { week: string; pct: number }[];
  lastUpdates: { id: string; text: string; by: string; when: string }[];
  drawingsLabel: string;
  drawingsHref: string;
  boqLabel: string;
  boqHref: string;
}

const DEFAULT_HOME_DATA: HomeDataState = {
  projectName: mockProject.name,
  siteName: mockProject.site,
  endDate: mockProject.end,
  userName: mockProject.user.name,
  userInitials: mockProject.user.initials,
  activityCount: mockActivities.length,
  overallPct: mockSummary.overallPct,
  plannedOverallPct: mockSummary.plannedOverallPct,
  behindDays: mockProject.behindDays,
  completed: mockSummary.completed,
  delayed: mockSummary.delayed,
  remaining: mockSummary.remaining,
  statusCounts: mockStatusCounts,
  sections: mockSectionProgress(),
  weeklyProgress: mockWeeklyProgress,
  lastUpdates: mockLastUpdates,
  drawingsLabel: `${mockPinned.drawings.sheets} sheets`,
  drawingsHref: "/project-data/d-drawings",
  boqLabel: `Rev ${mockPinned.boq.revision}`,
  boqHref: "/project-data/d-boq",
};

export default function HomeClient() {
  const { user, activeProjectId } = useProject();
  const [data, setData] = useState<HomeDataState>(DEFAULT_HOME_DATA);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  useEffect(() => {
    if (!user || !activeProjectId) return;
    let cancelled = false;

    const load = () => {
      fetch(`/api/notifications?projectId=${encodeURIComponent(activeProjectId)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!json || cancelled || !Array.isArray(json.notifications)) return;
          setNotifications(json.notifications as AppNotification[]);
        })
        .catch(() => {});

      fetch(`/api/dashboard/home?projectId=${encodeURIComponent(activeProjectId)}`, {
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (!json || cancelled) return;
          setData({
            projectName: json.projectName ?? mockProject.name,
            siteName: json.siteName ?? "Main Site",
            endDate: json.endDate ?? "TBD",
            userName: json.userName ?? mockProject.user.name,
            userInitials: json.userInitials ?? "RE",
            activityCount: Number(json.activityCount ?? 0),
            overallPct: Number(json.metrics?.overallPct ?? 0),
            plannedOverallPct: Number(json.metrics?.plannedOverallPct ?? 0),
            behindDays: Number(json.metrics?.behindDays ?? 0),
            completed: Number(json.metrics?.completed ?? 0),
            delayed: Number(json.metrics?.delayed ?? 0),
            remaining: Number(json.metrics?.remaining ?? 0),
            statusCounts: json.metrics?.statusCounts ?? mockStatusCounts,
            sections: Array.isArray(json.metrics?.sections) ? json.metrics.sections : [],
            weeklyProgress:
              Array.isArray(json.metrics?.weeklyProgress) && json.metrics.weeklyProgress.length >= 2
                ? json.metrics.weeklyProgress
                : mockWeeklyProgress,
            lastUpdates: Array.isArray(json.lastUpdates) ? json.lastUpdates : [],
            drawingsLabel: `${Number(json.pinned?.drawingsCount ?? 0)} sheets`,
            drawingsHref: json.pinned?.drawingsHref ?? "/project-data",
            boqLabel: String(json.pinned?.boqRevision ?? "Rev 1"),
            boqHref: json.pinned?.boqHref ?? "/project-data",
          });
        })
        .catch(() => {
          // Keep current state when offline
        });
    };

    load();
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", load);
    };
  }, [user, activeProjectId]);

  return (
    <div className="lg:hidden">
      {/* 1. Header */}
      <header className="mb-5 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label={`Notifications${notifications.length > 0 ? ` (${notifications.length})` : ""}`}
            onClick={() => setNotifOpen(true)}
            className="relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]"
          >
            <Bell size={22} strokeWidth={1.8} aria-hidden="true" />
            {notifications.length > 0 && (
              <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full bg-amber-dark ring-2 ring-white" />
            )}
          </button>
          <span
            role="img"
            aria-label={data.userName}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-[16px] font-extrabold text-white"
          >
            {data.userInitials}
          </span>
        </div>
      </header>

      {/* 2. Project card */}
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[16px] text-muted">
              {data.projectName} · {data.siteName}
            </p>
            <p className="mt-0.5 text-[20px]">Overall Progress</p>
          </div>
          <button
            type="button"
            aria-label="Pick a date"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]"
          >
            <CalendarDays size={24} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <p className="mt-1 text-[56px] font-extrabold leading-tight">{data.overallPct.toFixed(1)}%</p>
        <div className="mb-4 mt-1 flex items-end justify-between">
          <div>
            <p className="text-[16px] text-muted">End</p>
            <p className="text-[20px] font-bold">{data.endDate}</p>
          </div>
          <div className="text-right">
            <p className="text-[16px] text-muted">Behind plan</p>
            <p className="text-[20px] font-bold">{data.behindDays} days</p>
          </div>
        </div>
        <HatchedProgressBar
          value={data.overallPct}
          todayMarker={data.plannedOverallPct}
          label="Overall progress"
        />
      </Card>

      {/* 3. Project Data shortcuts */}
      <SectionTitle title="Project Data" href="/project-data" />
      <div className="flex gap-3">
        <Link
          href={data.drawingsHref}
          className="flex min-h-[72px] flex-1 items-center gap-3 rounded-[24px] bg-white p-3 shadow-[0_8px_22px_rgba(214,128,60,0.13)]"
        >
          <IconTile icon={Ruler} tone="sand" className="h-12 w-12" />
          <span>
            <span className="block text-[18px] font-bold leading-tight">Drawings</span>
            <span className="block text-[14px] text-muted">{data.drawingsLabel}</span>
          </span>
        </Link>
        <Link
          href={data.boqHref}
          className="flex min-h-[72px] flex-1 items-center gap-3 rounded-[24px] bg-white p-3 shadow-[0_8px_22px_rgba(214,128,60,0.13)]"
        >
          <IconTile icon={FileText} tone="sand" className="h-12 w-12" />
          <span>
            <span className="block text-[18px] font-bold leading-tight">BOQ</span>
            <span className="block text-[14px] text-muted">{data.boqLabel}</span>
          </span>
        </Link>
      </div>

      {/* 4. Start Today's DPR */}
      <Button href="/dpr" className="mt-5 min-h-[60px] w-full text-[19px]">
        <ClipboardList size={24} strokeWidth={1.9} aria-hidden="true" />
        Start Today’s DPR
      </Button>

      {/* 5. Activity tiles */}
      <SectionTitle title="Activities" href="/progress" />
      <div className="flex gap-3">
        <KpiTile value={data.completed} label="Completed" tone="orange" />
        <KpiTile value={data.delayed} label="Delayed" tone="deep" />
        <KpiTile value={data.remaining} label="Remaining" tone="grey" />
      </div>

      {/* 6. Below the fold */}
      <SectionTitle title="Activity status" />
      {data.activityCount === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No activities yet"
          description="Import your project BOQ to build the tracking sheet and progress charts."
          actionLabel="Import BOQ"
          actionHref="/more/boq-import"
        />
      ) : (
        <Card className="p-5">
          <DonutChart counts={data.statusCounts} />
        </Card>
      )}

      <SectionTitle title="Progress by section" />
      {data.activityCount === 0 ? (
        <EmptyState
          icon={FileText}
          title="No work sections yet"
          description="Section progress appears automatically once your BOQ is confirmed."
          actionLabel="Open Progress"
          actionHref="/progress"
        />
      ) : (
        <Card className="p-5">
          <SectionBars sections={data.sections} />
        </Card>
      )}

      <SectionTitle title="Weekly progress" />
      <Card className="p-5">
        <WeeklyLine points={data.weeklyProgress} />
      </Card>

      <SectionTitle title="Last updates" />
      {data.lastUpdates.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No updates yet"
          description="Submit your first Daily Progress Report to see site updates here."
          actionLabel="Start Today’s DPR"
          actionHref="/dpr"
        />
      ) : (
        <Card className="p-5">
          <LastUpdates items={data.lastUpdates} />
        </Card>
      )}

      <BottomSheet
        open={notifOpen}
        title={`Notifications${notifications.length > 0 ? ` (${notifications.length})` : ""}`}
        onClose={() => setNotifOpen(false)}
      >
        {notifications.length === 0 ? (
          <p className="py-4 text-center text-[14px] text-muted">
            All clear — no overdue milestones, missing DPRs, or delayed alerts right now.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {notifications.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.href}
                  onClick={() => setNotifOpen(false)}
                  className={`flex items-start gap-3 rounded-2xl p-3.5 ${
                    n.severity === "critical" ? "bg-st-critical/50" : "bg-st-delayed/50"
                  }`}
                >
                  <AlertTriangle size={18} className="mt-0.5 shrink-0 text-ink" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-bold text-ink">{n.title}</p>
                    <p className="mt-0.5 text-[12px] text-muted">{n.detail}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </BottomSheet>
    </div>
  );
}
