import { CheckCircle2, CircleDashed, Clock, PauseCircle, AlertOctagon, AlertTriangle } from "lucide-react";
import { STATUS_LABEL, type Status } from "@/lib/status";

const STYLE: Record<Status, { bg: string; Icon: typeof Clock }> = {
  not_started: { bg: "bg-st-not-started", Icon: CircleDashed },
  in_progress: { bg: "bg-st-in-progress", Icon: Clock },
  delayed: { bg: "bg-st-delayed", Icon: AlertTriangle },
  critical: { bg: "bg-st-critical", Icon: AlertOctagon },
  on_hold: { bg: "bg-st-on-hold", Icon: PauseCircle },
  completed: { bg: "bg-st-completed", Icon: CheckCircle2 },
};

/** Status is always colour + icon + text label (S4). */
export default function StatusChip({ status }: { status: Status }) {
  const { bg, Icon } = STYLE[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] font-bold text-ink ${bg}`}>
      <Icon size={14} strokeWidth={2.2} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}
