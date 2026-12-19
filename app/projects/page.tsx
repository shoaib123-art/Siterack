import Link from "next/link";
import DonutChart from "@/components/home/DonutChart";
import SectionBars from "@/components/home/SectionBars";
import WeeklyLine from "@/components/home/WeeklyLine";
import Card from "@/components/ui/Card";
import HatchedProgressBar from "@/components/ui/HatchedProgressBar";
import StatusChip from "@/components/ui/StatusChip";
import Tag from "@/components/ui/Tag";
import {
  activities,
  documents,
  dprReportsList,
  initialDprIssues,
  initialDprNotices,
  initialMilestones,
  project,
  statusCounts,
  summary,
  TODAY,
  weeklyProgress,
} from "@/data/mock";

function sectionProgress() {
  const map = new Map<string, { amount: number; earned: number }>();
  for (const a of activities) {
    const cur = map.get(a.section) ?? { amount: 0, earned: 0 };
    cur.amount += a.boqQty * a.rate;
    cur.earned += Math.min(a.done, a.boqQty) * a.rate;
    map.set(a.section, cur);
  }
  return [...map.entries()].map(([name, v]) => ({ name, pct: (v.earned / v.amount) * 100 }));
}

export default function ProjectsDashboardPage() {
  return (
    <div className="space-y-6">
      {/* Top summary card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[14px] font-bold text-muted">
              {project.name} · {project.site} ({project.district})
            </p>
            <p className="mt-1 text-[44px] font-extrabold leading-none text-ink">
              {summary.overallPct.toFixed(1)}%
            </p>
          </div>
          <div className="flex gap-6 text-[14px]">
            <div>
              <p className="text-muted">End date</p>
              <p className="text-[18px] font-extrabold text-ink">{project.end}</p>
            </div>
            <div>
              <p className="text-muted">Behind plan</p>
              <p className="text-[18px] font-extrabold text-deep-2">{project.behindDays} days</p>
            </div>
            <div>
              <p className="text-muted">Documents</p>
              <p className="text-[18px] font-extrabold text-ink">{documents.length} files</p>
            </div>
          </div>
        </div>
        <div className="mt-5">
          <HatchedProgressBar value={summary.overallPct} todayMarker={summary.plannedOverallPct} />
        </div>
      </Card>

      {/* Charts grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h2 className="mb-4 text-[16px] font-extrabold text-ink">Activity Status</h2>
          <DonutChart counts={statusCounts} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 text-[16px] font-extrabold text-ink">Progress by Section</h2>
          <SectionBars sections={sectionProgress()} />
        </Card>
        <Card className="p-5">
          <h2 className="mb-4 text-[16px] font-extrabold text-ink">Weekly Progress</h2>
          <WeeklyLine points={weeklyProgress} />
        </Card>
      </div>

      {/* Milestones & Recent DPRs */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-ink">Milestones</h2>
            <Link href="/progress" className="text-[13px] font-bold text-amber-dark hover:underline">
              Tracking sheet →
            </Link>
          </div>
          <ul className="divide-y divide-grey-soft">
            {initialMilestones.map((m) => {
              const linked = activities.filter((a) => m.linkedActivityIds.includes(a.id));
              const avg = linked.length ? linked.reduce((s, a) => s + a.pct, 0) / linked.length : 0;
              const overdue = Date.parse(TODAY) > Date.parse(m.dueDate) && avg < 100;
              const st = avg >= 100 ? "completed" : overdue ? "critical" : avg > 0 ? "in_progress" : "not_started";
              return (
                <li key={m.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div>
                    <p className="font-bold text-ink">{m.title}</p>
                    <p className="text-[12px] text-muted">Due {m.dueDate} · {avg.toFixed(0)}%</p>
                  </div>
                  <StatusChip status={st} />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-ink">Recent DPRs</h2>
            <Link href="/dpr-reports" className="text-[13px] font-bold text-amber-dark hover:underline">
              All DPRs →
            </Link>
          </div>
          <ul className="divide-y divide-grey-soft">
            {dprReportsList.slice(0, 4).map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="font-bold text-ink">
                    {d.reportNo} · {d.site}
                  </p>
                  <p className="text-[12px] text-muted">
                    {d.date} · {d.author} · {d.skilled} skilled, {d.unskilled} unskilled
                  </p>
                </div>
                <Tag tone={d.checkin === "Inside geofence" ? "green" : "amber"}>{d.checkin}</Tag>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* Open Issues, Notices & Documents Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h2 className="mb-3 text-[16px] font-extrabold text-ink">Open Issues &amp; Notices</h2>
          <div className="space-y-3">
            {initialDprIssues.map((iss) => (
              <div key={iss.id} className="rounded-2xl bg-cream p-3.5">
                <div className="mb-1 flex items-center justify-between">
                  <Tag tone="amber">{iss.type}</Tag>
                  <span className="text-[12px] font-bold text-muted">{iss.owner}</span>
                </div>
                <p className="text-[13px] font-medium text-ink">{iss.description}</p>
              </div>
            ))}
            {initialDprNotices.map((n) => (
              <div key={n.id} className="rounded-2xl bg-st-critical/25 p-3.5">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-[12px] font-extrabold text-ink">{n.reference} · Due {n.deadline}</span>
                  <Tag tone="red">{n.status}</Tag>
                </div>
                <p className="text-[13px] font-medium text-ink">{n.text}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-ink">Documents Summary</h2>
            <Link href="/project-data" className="text-[13px] font-bold text-amber-dark hover:underline">
              Open library →
            </Link>
          </div>
          <ul className="divide-y divide-grey-soft">
            {documents.slice(0, 5).map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <Link href={`/project-data/${doc.id}`} className="min-w-0 flex-1 hover:underline">
                  <p className="truncate font-bold text-ink">{doc.title}</p>
                  <p className="text-[12px] text-muted">{doc.category} · {doc.date}</p>
                </Link>
                <Tag tone={doc.result === "Pass" ? "green" : doc.result === "Fail" ? "red" : "sand"}>
                  {doc.result ?? doc.type}
                </Tag>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
