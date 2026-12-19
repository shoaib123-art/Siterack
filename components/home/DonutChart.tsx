import { STATUS_COLOR, STATUS_LABEL, type Status } from "@/lib/status";

/** Donut of activity statuses with a text legend (status is never colour only). */
export default function DonutChart({ counts }: { counts: Record<Status, number> }) {
  const entries = (Object.keys(counts) as Status[]).filter((s) => counts[s] > 0);
  const total = entries.reduce((s, k) => s + counts[k], 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex items-center gap-5">
      <svg width="132" height="132" viewBox="0 0 132 132" role="img" aria-label={`${total} activities by status`}>
        <g transform="rotate(-90 66 66)">
          {entries.map((s) => {
            const len = (counts[s] / total) * c;
            const el = (
              <circle
                key={s}
                cx="66"
                cy="66"
                r={r}
                fill="none"
                stroke={STATUS_COLOR[s]}
                strokeWidth="22"
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
        </g>
        <text x="66" y="64" textAnchor="middle" className="fill-ink text-[26px] font-extrabold">
          {total}
        </text>
        <text x="66" y="82" textAnchor="middle" className="fill-muted text-[12px] font-bold">
          activities
        </text>
      </svg>
      <ul className="flex-1 space-y-2">
        {entries.map((s) => (
          <li key={s} className="flex items-center gap-2 text-[14px] font-bold">
            <span className="h-3.5 w-3.5 rounded-full border border-ink/10" style={{ background: STATUS_COLOR[s] }} />
            <span className="flex-1">{STATUS_LABEL[s]}</span>
            <span>{counts[s]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
