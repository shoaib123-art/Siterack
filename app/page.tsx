import { Bell } from "lucide-react";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";
import Logo from "@/components/ui/Logo";
import HatchedProgressBar from "@/components/ui/HatchedProgressBar";
import KpiTile from "@/components/ui/KpiTile";
import StatusChip from "@/components/ui/StatusChip";
import Tag from "@/components/ui/Tag";
import Button from "@/components/ui/Button";
import { project, summary } from "@/data/mock";
import type { Status } from "@/lib/status";

const ALL_STATUSES: Status[] = ["not_started", "in_progress", "delayed", "critical", "on_hold", "completed"];

// F1 placeholder: the real Home screen is built in step F2.
export default function HomePage() {
  return (
    <>
      <header className="mb-5 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-3">
          <IconTile icon={Bell} />
          <span
            aria-label={project.user.name}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[15px] font-extrabold text-white"
          >
            {project.user.initials}
          </span>
        </div>
      </header>

      <Card className="mb-4 p-5">
        <p className="text-muted">Home – placeholder (built in F2)</p>
        <p className="mt-1 text-[52px] font-extrabold leading-none">{summary.overallPct.toFixed(1)}%</p>
        <div className="mt-4">
          <HatchedProgressBar value={summary.overallPct} todayMarker={summary.plannedOverallPct} />
        </div>
      </Card>

      <div className="mb-4 flex gap-3">
        <KpiTile value={summary.completed} label="Completed" tone="orange" />
        <KpiTile value={summary.delayed} label="Delayed" tone="deep" />
        <KpiTile value={summary.remaining} label="Remaining" tone="grey" />
      </div>

      <Card className="mb-4 flex flex-wrap gap-2 p-4">
        {ALL_STATUSES.map((s) => (
          <StatusChip key={s} status={s} />
        ))}
      </Card>

      <Card className="mb-4 flex flex-wrap gap-2 p-4">
        <Tag>PDF</Tag>
        <Tag tone="green">Pass</Tag>
        <Tag tone="amber">Steel – low</Tag>
        <Tag tone="red">Vibrator – breakdown</Tag>
      </Card>

      <Button href="/dpr" className="w-full">
        Start Today’s DPR
      </Button>
    </>
  );
}
