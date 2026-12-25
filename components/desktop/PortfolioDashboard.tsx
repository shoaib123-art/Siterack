"use client";

import { ArrowUpRight, Info, MapPin } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import HatchedProgressBar from "@/components/ui/HatchedProgressBar";
import StatusChip from "@/components/ui/StatusChip";
import {
  monthlyPortfolioTrend,
  portfolioProjects,
  type PortfolioProject,
} from "@/data/mock";
import { STATUS_COLOR, type Status } from "@/lib/status";

/** Mini curved arc gauge matching the left KPI stack in the desktop reference. */
function MiniArcGauge({ pct, color }: { pct: number; color: string }) {
  const r = 34;
  const c = Math.PI * r; // half-circle
  const dash = (Math.min(100, Math.max(0, pct)) / 100) * c;
  return (
    <svg width="78" height="46" viewBox="0 0 84 48" aria-hidden="true" className="shrink-0">
      <path
        d="M 8 44 A 34 34 0 0 1 76 44"
        fill="none"
        stroke="#e4dad0"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M 8 44 A 34 34 0 0 1 76 44"
        fill="none"
        stroke={color}
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${c}`}
      />
    </svg>
  );
}

/** Segmented semi-circle radial gauge matching "Indicators" in the desktop reference. */
function SegmentedGauge({ pct }: { pct: number }) {
  const totalSegments = 12;
  const filled = Math.round((Math.min(100, Math.max(0, pct)) / 100) * totalSegments);
  return (
    <div className="relative mx-auto flex h-[150px] w-[240px] items-end justify-center">
      <svg viewBox="0 0 240 135" className="h-full w-full" role="img" aria-label={`Average progress ${pct.toFixed(1)}%`}>
        {Array.from({ length: totalSegments }).map((_, idx) => {
          const angleDeg = -180 + (idx * 180) / (totalSegments - 1);
          const rad = (angleDeg * Math.PI) / 180;
          const cx = Number((120 + Math.cos(rad) * 86).toFixed(2));
          const cy = Number((116 + Math.sin(rad) * 86).toFixed(2));
          const deg = Number(angleDeg.toFixed(2));
          const isFilled = idx < filled;
          const fill = isFilled
            ? idx < 4
              ? "#dc5a1e"
              : idx < 8
                ? "#ee8a22"
                : "#f8b04a"
            : "#e4dad0";
          return (
            <rect
              key={idx}
              x={Number((cx - 11).toFixed(2))}
              y={Number((cy - 5).toFixed(2))}
              width="22"
              height="10"
              rx="5"
              fill={fill}
              transform={`rotate(${deg} ${cx} ${cy})`}
            />
          );
        })}
      </svg>
      <div className="absolute bottom-2 text-center">
        <p className="text-[30px] font-extrabold leading-none text-ink">{pct.toFixed(1)}%</p>
        <p className="mt-1 text-[13px] font-bold text-muted">Average</p>
      </div>
    </div>
  );
}

export default function PortfolioDashboard() {
  const { user } = useProject();
  const [projectsList, setProjectsList] = useState<PortfolioProject[]>(portfolioProjects);
  const [districtFilter, setDistrictFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"All" | Status>("All");
  const [selectedSite, setSelectedSite] = useState<PortfolioProject>(portfolioProjects[0]);
  const [activeMonthIdx, setActiveMonthIdx] = useState(6); // Jul highlighted by default

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/dashboard/portfolio", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled || !Array.isArray(data.portfolioProjects) || data.portfolioProjects.length === 0) return;
        setProjectsList(data.portfolioProjects as PortfolioProject[]);
        setSelectedSite(data.portfolioProjects[0] as PortfolioProject);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const kpis = useMemo(() => {
    const projectsCount = projectsList.length;
    const totalSites = projectsList.reduce((s, p) => s + p.sitesCount, 0);
    const avgProgress =
      projectsList.reduce((s, p) => s + p.progressPct, 0) / Math.max(1, projectsCount);
    const delayedSites = projectsList
      .filter((p) => p.status === "delayed" || p.status === "critical")
      .reduce((s, p) => s + p.sitesCount, 0);
    const dprsToday = projectsList.reduce((s, p) => s + p.dprsToday, 0);
    const dprsExpected = projectsList.reduce((s, p) => s + p.dprsExpected, 0);
    const openNotices = projectsList.reduce((s, p) => s + p.openNotices, 0);
    return {
      projectsCount,
      totalSites,
      avgProgress,
      delayedSites,
      dprsToday,
      dprsExpected,
      dprPct: (dprsToday / Math.max(1, dprsExpected)) * 100,
      openNotices,
    };
  }, [projectsList]);

  const filteredProjects = useMemo(() => {
    return projectsList.filter((p) => {
      const okDist = districtFilter === "All" || p.district === districtFilter;
      const okStatus = statusFilter === "All" || p.status === statusFilter;
      return okDist && okStatus;
    });
  }, [projectsList, districtFilter, statusFilter]);

  const activeMonth = monthlyPortfolioTrend[activeMonthIdx];

  return (
    <div className="space-y-6">
      {/* TOP BENTO ROW (Constier-inspired: left stacked KPI arcs + right Site Map & Time Estimate overlay) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left stacked KPI card group */}
        <Card className="divide-y divide-grey-soft p-5 xl:col-span-4">
          <Link href="/projects" className="group flex items-center justify-between gap-3 pb-4">
            <div>
              <p className="text-[13px] font-bold text-muted">Average Progress</p>
              <p className="mt-1 text-[32px] font-extrabold leading-none text-ink">
                {kpis.avgProgress.toFixed(1)}%
              </p>
              <span className="mt-2 inline-block rounded-full bg-st-completed px-2.5 py-0.5 text-[12px] font-bold text-ink">
                ↗ +4.2% this month
              </span>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ArrowUpRight size={18} className="text-muted group-hover:text-ink" aria-hidden="true" />
              <MiniArcGauge pct={kpis.avgProgress} color="#ee8a22" />
            </div>
          </Link>

          <Link href="/dpr-reports" className="group flex items-center justify-between gap-3 py-4">
            <div>
              <p className="text-[13px] font-bold text-muted">DPRs Today vs Expected</p>
              <p className="mt-1 text-[32px] font-extrabold leading-none text-ink">
                {kpis.dprsToday}/{kpis.dprsExpected}
              </p>
              <span className="mt-2 inline-block rounded-full bg-st-in-progress px-2.5 py-0.5 text-[12px] font-bold text-ink">
                {kpis.dprPct.toFixed(0)}% submitted
              </span>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ArrowUpRight size={18} className="text-muted group-hover:text-ink" aria-hidden="true" />
              <MiniArcGauge pct={kpis.dprPct} color="#3b82f6" />
            </div>
          </Link>

          <Link href="/dpr-reports" className="group flex items-center justify-between gap-3 pt-4">
            <div>
              <p className="text-[13px] font-bold text-muted">Delayed Sites &amp; Open Notices</p>
              <p className="mt-1 text-[32px] font-extrabold leading-none text-ink">
                {kpis.delayedSites} <span className="text-[16px] font-bold text-muted">sites</span>
              </p>
              <span className="mt-2 inline-block rounded-full bg-st-critical px-2.5 py-0.5 text-[12px] font-bold text-ink">
                {kpis.openNotices} open notices
              </span>
            </div>
            <div className="flex flex-col items-end gap-2">
              <ArrowUpRight size={18} className="text-muted group-hover:text-ink" aria-hidden="true" />
              <MiniArcGauge pct={(kpis.delayedSites / kpis.totalSites) * 100} color="#dc5a1e" />
            </div>
          </Link>
        </Card>

        {/* Right hero card: Colour-coded Site Map + floating Time Estimate hatched bar card */}
        <Card className="relative min-h-[360px] overflow-hidden p-5 xl:col-span-8">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-extrabold text-ink">Site Map (All Sites by Status)</h2>
              <p className="text-[13px] text-muted">
                Click a site pin to inspect progress · {kpis.projectsCount} projects, {kpis.totalSites} sites
              </p>
            </div>
          </div>

          {/* Warm architectural map canvas */}
          <div className="relative h-[286px] w-full overflow-hidden rounded-[20px] border border-grey/70 bg-gradient-to-br from-cream via-peach/40 to-sand/60">
            {/* Subtle architectural grid lines */}
            <div
              aria-hidden="true"
              className="absolute inset-0 opacity-40"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #e4dad0 1px, transparent 1px), linear-gradient(to bottom, #e4dad0 1px, transparent 1px)",
                backgroundSize: "36px 36px",
              }}
            />

            {/* Site pins coloured by status */}
            {portfolioProjects.map((p) => {
              const active = selectedSite.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedSite(p)}
                  style={{ left: `${p.mapX}%`, top: `${p.mapY}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-extrabold text-ink shadow-md transition-transform ${
                    active ? "z-20 scale-110 ring-2 ring-ink" : "z-10 hover:scale-105"
                  }`}
                  aria-label={`${p.name} — ${p.progressPct}%`}
                >
                  <span
                    className="flex h-6 w-6 items-center justify-center rounded-full border border-ink/20"
                    style={{ background: STATUS_COLOR[p.status] }}
                  >
                    <MapPin size={13} aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-white/95 px-2 py-0.5 shadow-sm">
                    {p.district} · {p.progressPct}%
                  </span>
                </button>
              );
            })}

            {/* Floating Time Estimate Card (directly inspired by Constier reference!) */}
            <div className="absolute right-4 top-4 z-20 w-[268px] rounded-[20px] bg-white/95 p-4 shadow-[0_12px_28px_rgba(43,36,32,0.12)] backdrop-blur">
              <div className="flex items-center justify-between text-[12px] font-bold text-muted">
                <span className="inline-flex items-center gap-1">
                  Time Estimate <Info size={13} aria-hidden="true" />
                </span>
                <span className="text-ink">{selectedSite.district}</span>
              </div>
              <p className="mt-1 text-[22px] font-extrabold text-ink">7 months</p>
              <p className="mt-0.5 truncate text-[12px] font-bold text-muted">{selectedSite.name}</p>
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[11px] font-bold text-muted">
                  <span>Actual {selectedSite.progressPct}%</span>
                  <span>Today · 18 Dec</span>
                </div>
                <HatchedProgressBar
                  value={selectedSite.progressPct}
                  todayMarker={selectedSite.plannedPct}
                  label={`${selectedSite.name} progress`}
                />
                <div className="mt-2 flex justify-between text-[11px] text-muted">
                  <div>
                    <p>Start date</p>
                    <p className="font-bold text-ink">01 Sep 2026</p>
                  </div>
                  <div className="text-right">
                    <p>End date</p>
                    <p className="font-bold text-ink">30 Mar 2027</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom-left legend */}
            <div className="absolute bottom-3 left-3 z-20 flex flex-wrap gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-ink shadow-sm">
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-st-completed" />Done</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-st-in-progress" />In progress</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-st-delayed" />Delayed</span>
              <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-st-critical" />Critical</span>
            </div>
          </div>
        </Card>
      </div>

      {/* MIDDLE ROW: Monthly Progress vertical pill-bar chart + Indicators segmented radial gauge */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Card className="p-6 xl:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[13px] font-bold text-muted">Portfolio Progress Trend</p>
              <div className="mt-1 flex items-center gap-2.5">
                <span className="text-[30px] font-extrabold text-ink">{activeMonth.pct}.0%</span>
                <span className="rounded-full bg-st-completed px-2.5 py-0.5 text-[12px] font-bold text-ink">
                  {activeMonth.month} 2026
                </span>
              </div>
            </div>
            <span className="rounded-full bg-grey-soft px-4 py-2 text-[13px] font-bold text-ink">
              Monthly
            </span>
          </div>

          <div className="mt-6 flex h-[180px] items-end gap-2.5">
            {monthlyPortfolioTrend.map((m, idx) => {
              const isSelected = idx === activeMonthIdx;
              return (
                <button
                  key={m.month}
                  type="button"
                  onClick={() => setActiveMonthIdx(idx)}
                  className="group flex flex-1 flex-col items-center gap-2"
                  aria-label={`${m.month}: ${m.pct}%`}
                >
                  <div className="relative flex h-[146px] w-full items-end justify-center">
                    <div
                      className={`w-full max-w-[34px] rounded-t-2xl transition-all ${
                        isSelected
                          ? "bg-deep-grad shadow-[0_8px_18px_rgba(220,90,30,0.3)]"
                          : "bg-gradient-to-t from-peach/70 to-sand group-hover:from-orange-1/60"
                      }`}
                      style={{ height: `${Math.max(18, m.pct)}%` }}
                    />
                  </div>
                  <span
                    className={`text-[12px] font-bold ${
                      isSelected ? "text-ink" : "text-muted"
                    }`}
                  >
                    {m.month}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        <Card className="flex flex-col justify-between p-6 xl:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-ink">Indicators</h2>
            <span className="text-[12px] font-bold text-muted">All sites</span>
          </div>

          <SegmentedGauge pct={kpis.avgProgress} />

          <dl className="mt-4 space-y-2.5 border-t border-grey-soft pt-4 text-[14px]">
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-deep-2" />
                Active Projects
              </dt>
              <dd className="font-extrabold text-ink">{kpis.projectsCount}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-orange-2" />
                Total Sites
              </dt>
              <dd className="font-extrabold text-ink">{kpis.totalSites}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="flex items-center gap-2 text-muted">
                <span className="h-2.5 w-2.5 rounded-full bg-grey" />
                Open Notices
              </dt>
              <dd className="font-extrabold text-ink">{kpis.openNotices}</dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* BOTTOM ROW: Portfolio Project Table with filters */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-extrabold text-ink">Projects Overview</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by district"
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="min-h-11 rounded-full bg-grey-soft px-4 text-[13px] font-bold text-ink"
            >
              <option value="All">All districts</option>
              <option value="Nowshera">Nowshera</option>
              <option value="Peshawar">Peshawar</option>
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "All" | Status)}
              className="min-h-11 rounded-full bg-grey-soft px-4 text-[13px] font-bold text-ink"
            >
              <option value="All">All statuses</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In progress</option>
              <option value="delayed">Delayed</option>
              <option value="critical">Critical</option>
            </select>
          </div>
        </div>

        {filteredProjects.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No projects match these filters"
            description="Try clearing the district or status filter to see all active projects."
            actionLabel="Reset filters"
            onAction={() => {
              setDistrictFilter("All");
              setStatusFilter("All");
            }}
          />
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b-2 border-grey-soft text-[12px] font-bold uppercase text-muted">
                <th className="py-3 pr-4">Project</th>
                <th className="px-4 py-3">District</th>
                <th className="min-w-[200px] px-4 py-3">Progress</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-center">DPRs Today</th>
                <th className="py-3 pl-4 text-right">Last DPR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-grey-soft">
              {filteredProjects.map((p) => (
                <tr key={p.id} className="hover:bg-cream/60">
                  <td className="py-3.5 pr-4">
                    <Link href="/projects" className="font-bold text-ink hover:underline">
                      {p.name}
                    </Link>
                    <p className="text-[12px] text-muted">{p.code} · {p.sitesCount} sites</p>
                  </td>
                  <td className="px-4 py-3.5 font-medium text-ink">{p.district}</td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <div className="hatch-rest h-3 flex-1 overflow-hidden rounded-full">
                        <div className="hatch-done h-full rounded-full" style={{ width: `${p.progressPct}%` }} />
                      </div>
                      <span className="w-12 text-right font-extrabold text-ink">{p.progressPct}%</span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusChip status={p.status} />
                  </td>
                  <td className="px-4 py-3.5 text-center font-bold text-ink">
                    {p.dprsToday}/{p.dprsExpected}
                  </td>
                  <td className="py-3.5 pl-4 text-right text-muted">{p.lastDprDate}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </Card>
    </div>
  );
}
