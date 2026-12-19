import { Bell, CalendarDays, ClipboardList, FileText, Ruler } from "lucide-react";
import Link from "next/link";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Logo from "@/components/ui/Logo";
import HatchedProgressBar from "@/components/ui/HatchedProgressBar";
import KpiTile from "@/components/ui/KpiTile";
import Button from "@/components/ui/Button";
import DonutChart from "@/components/home/DonutChart";
import SectionBars from "@/components/home/SectionBars";
import WeeklyLine from "@/components/home/WeeklyLine";
import LastUpdates from "@/components/home/LastUpdates";
import PortfolioDashboard from "@/components/desktop/PortfolioDashboard";
import EmptyState from "@/components/ui/EmptyState";
import { activities, lastUpdates, pinned, project, statusCounts, summary, weeklyProgress } from "@/data/mock";

// Progress per work section = share of BOQ amount executed (S5.3 weighting).
function sectionProgress() {
  const map = new Map<string, { amount: number; earned: number }>();
  for (const a of activities) {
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

export default function HomePage() {
  return (
    <>
      {/* Desktop Portfolio Dashboard (>= 1024 px) */}
      <div className="hidden lg:block">
        <PortfolioDashboard />
      </div>

      {/* Phone Home Screen (< 1024 px): completely unchanged */}
      <div className="lg:hidden">
      {/* 1. Header */}
      <header className="mb-5 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Notifications"
            className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-[0_6px_16px_rgba(214,128,60,0.13)]"
          >
            <Bell size={22} strokeWidth={1.8} aria-hidden="true" />
          </button>
          <span
            role="img"
            aria-label={project.user.name}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-ink text-[16px] font-extrabold text-white"
          >
            {project.user.initials}
          </span>
        </div>
      </header>

      {/* 2. Project card */}
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[16px] text-muted">
              {project.name} · {project.site}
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
        <p className="mt-1 text-[56px] font-extrabold leading-tight">{summary.overallPct.toFixed(1)}%</p>
        <div className="mb-4 mt-1 flex items-end justify-between">
          <div>
            <p className="text-[16px] text-muted">End</p>
            <p className="text-[20px] font-bold">{project.end}</p>
          </div>
          <div className="text-right">
            <p className="text-[16px] text-muted">Behind plan</p>
            <p className="text-[20px] font-bold">{project.behindDays} days</p>
          </div>
        </div>
        <HatchedProgressBar value={summary.overallPct} todayMarker={summary.plannedOverallPct} label="Overall progress" />
      </Card>

      {/* 3. Project Data shortcuts */}
      <SectionTitle title="Project Data" href="/project-data" />
      <div className="flex gap-3">
        <Link href="/project-data/d-drawings" className="flex min-h-[72px] flex-1 items-center gap-3 rounded-[24px] bg-white p-3 shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
          <IconTile icon={Ruler} tone="sand" className="h-12 w-12" />
          <span>
            <span className="block text-[18px] font-bold leading-tight">Drawings</span>
            <span className="block text-[14px] text-muted">{pinned.drawings.sheets} sheets</span>
          </span>
        </Link>
        <Link href="/project-data/d-boq" className="flex min-h-[72px] flex-1 items-center gap-3 rounded-[24px] bg-white p-3 shadow-[0_8px_22px_rgba(214,128,60,0.13)]">
          <IconTile icon={FileText} tone="sand" className="h-12 w-12" />
          <span>
            <span className="block text-[18px] font-bold leading-tight">BOQ</span>
            <span className="block text-[14px] text-muted">Rev {pinned.boq.revision}</span>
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
        <KpiTile value={summary.completed} label="Completed" tone="orange" />
        <KpiTile value={summary.delayed} label="Delayed" tone="deep" />
        <KpiTile value={summary.remaining} label="Remaining" tone="grey" />
      </div>

      {/* 6. Below the fold */}
      <SectionTitle title="Activity status" />
      {activities.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No activities yet"
          description="Import your project BOQ to build the tracking sheet and progress charts."
          actionLabel="Import BOQ"
          actionHref="/more/boq-import"
        />
      ) : (
        <Card className="p-5">
          <DonutChart counts={statusCounts} />
        </Card>
      )}

      <SectionTitle title="Progress by section" />
      {activities.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No work sections yet"
          description="Section progress appears automatically once your BOQ is confirmed."
          actionLabel="Open Progress"
          actionHref="/progress"
        />
      ) : (
        <Card className="p-5">
          <SectionBars sections={sectionProgress()} />
        </Card>
      )}

      <SectionTitle title="Weekly progress" />
      <Card className="p-5">
        <WeeklyLine points={weeklyProgress} />
      </Card>

      <SectionTitle title="Last updates" />
      {lastUpdates.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No updates yet"
          description="Submit your first Daily Progress Report to see site updates here."
          actionLabel="Start Today’s DPR"
          actionHref="/dpr"
        />
      ) : (
        <Card className="p-5">
          <LastUpdates items={lastUpdates} />
        </Card>
      )}
      </div>
    </>
  );
}
