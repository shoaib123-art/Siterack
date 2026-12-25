"use client";

import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import IconTile from "@/components/ui/IconTile";

const REPORT_CARDS = [
  {
    id: "tracking",
    title: "Progress Tracking Sheet",
    desc: "All BOQ activities, measured quantities, % complete, earned value, and status chips.",
    formats: ["Excel (.xlsx)", "PDF"],
  },
  {
    id: "weekly",
    title: "Weekly Progress Report",
    desc: "Compiled automatically from this week’s submitted DPRs with manpower, photos, and issues.",
    formats: ["PDF", "Excel (.xlsx)"],
  },
  {
    id: "monthly",
    title: "Monthly Progress Report",
    desc: "Executive summary, progress by section, milestones, and open contractor notices.",
    formats: ["PDF", "Excel (.xlsx)"],
  },
  {
    id: "register",
    title: "Document Register",
    desc: "Complete register of all 11 document categories with revision numbers and upload dates.",
    formats: ["Excel (.xlsx)"],
  },
];

export default function ReportsClient() {
  const { user, activeProjectId } = useProject();
  const [toast, setToast] = useState("");

  function handleExport(id: string, title: string, formatLabel: string) {
    if (!user || !activeProjectId) {
      setToast(`Sign in to download live ${title} (${formatLabel}).`);
      setTimeout(() => setToast(""), 3500);
      return;
    }

    const fmt = formatLabel.includes("Excel") ? "xlsx" : "pdf";
    const pid = encodeURIComponent(activeProjectId);
    const url =
      id === "tracking"
        ? `/api/progress/export?projectId=${pid}&format=${fmt}`
        : `/api/reports/compiled?projectId=${pid}&period=${encodeURIComponent(id)}&format=${fmt}`;

    window.open(url, "_blank");
    setToast(`Downloading ${title} (${formatLabel})…`);
    setTimeout(() => setToast(""), 3000);
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div role="status" className="rounded-2xl bg-ink px-4 py-3 text-[14px] font-bold text-white">
          {toast}
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {REPORT_CARDS.map((r) => (
          <Card key={r.id} className="flex flex-col justify-between p-6">
            <div>
              <div className="mb-3 flex items-center gap-3">
                <IconTile icon={r.id === "tracking" ? FileSpreadsheet : FileText} tone="sand" />
                <h2 className="text-[18px] font-extrabold text-ink">{r.title}</h2>
              </div>
              <p className="text-[14px] leading-relaxed text-muted">{r.desc}</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              {r.formats.map((fmt, idx) => (
                <Button
                  key={fmt}
                  variant={idx === 0 ? "primary" : "soft"}
                  onClick={() => handleExport(r.id, r.title, fmt)}
                  className="min-h-11 px-4 text-[13px]"
                >
                  <Download size={15} aria-hidden="true" />
                  Export {fmt}
                </Button>
              ))}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
