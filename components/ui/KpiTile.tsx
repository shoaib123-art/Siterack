type Tone = "orange" | "deep" | "grey";

const TONE: Record<Tone, string> = {
  orange: "bg-orange-grad text-ink",
  deep: "bg-deep-grad text-white", // number is 24 px+, so white is allowed
  grey: "bg-grey text-ink",
};

/** Count tile (Completed / Delayed / Remaining). White text only because the number is 24 px+. */
export default function KpiTile({
  value,
  label,
  tone,
}: {
  value: number;
  label: string;
  tone: Tone;
}) {
  return (
    <div className={`flex min-h-[104px] flex-1 flex-col justify-between rounded-[24px] p-4 ${TONE[tone]}`}>
      <span className="text-[34px] font-extrabold leading-none">{value}</span>
      <span className="text-[15px] font-bold text-ink">{label}</span>
    </div>
  );
}
