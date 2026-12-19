/** Small weekly progress line (SVG, no chart library). */
export default function WeeklyLine({ points }: { points: { week: string; pct: number }[] }) {
  const w = 320;
  const h = 120;
  const pad = 14;
  const max = Math.max(...points.map((p) => p.pct), 1);
  const x = (i: number) => pad + (i * (w - pad * 2)) / (points.length - 1);
  const y = (v: number) => h - 24 - (v / max) * (h - 44);
  const path = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(p.pct)}`).join(" ");
  const last = points[points.length - 1];

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label={`Weekly progress, now ${last.pct}%`}>
      <path d={path} fill="none" stroke="#ee8a22" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p, i) => (
        <g key={p.week}>
          <circle cx={x(i)} cy={y(p.pct)} r={i === points.length - 1 ? 6 : 4} fill={i === points.length - 1 ? "#2b2420" : "#ee8a22"} />
          <text x={x(i)} y={h - 4} textAnchor="middle" className="fill-muted text-[11px] font-bold">
            {p.week}
          </text>
        </g>
      ))}
      <text x={x(points.length - 1)} y={y(last.pct) - 12} textAnchor="end" className="fill-ink text-[13px] font-extrabold">
        {last.pct}%
      </text>
    </svg>
  );
}
