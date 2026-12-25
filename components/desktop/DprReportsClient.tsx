"use client";

import { AlertTriangle, Download, FileText, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import Tag from "@/components/ui/Tag";
import { dprReportsList, missingDprSites } from "@/data/mock";

type DprRowItem = {
  id: string;
  reportNo: string;
  date: string;
  site: string;
  district: string;
  project: string;
  author: string;
  checkin: "Inside geofence" | "Away from site";
  siteStatus: "Working" | "Partly working" | "Stopped";
  skilled: number;
  unskilled: number;
  docId?: string;
  hasPdf?: boolean;
};

type MissingSiteItem = {
  id: string;
  site: string;
  project: string;
  inspector: string;
  lastDpr: string;
};

export default function DprReportsClient() {
  const { user } = useProject();
  const [reports, setReports] = useState<DprRowItem[]>(dprReportsList);
  const [missingSites, setMissingSites] = useState<MissingSiteItem[]>(missingDprSites);
  const [district, setDistrict] = useState("All");
  const [checkinFilter, setCheckinFilter] = useState("All");
  const [exported, setExported] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/dashboard/portfolio", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        if (Array.isArray(data.dprReports)) setReports(data.dprReports as DprRowItem[]);
        if (Array.isArray(data.missingDprSites)) setMissingSites(data.missingDprSites as MissingSiteItem[]);
      })
      .catch(() => {});

    fetch("/api/ai/dpr-assist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "daily_summary" }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        setAiSummary(data.aiEnabled && data.summary ? String(data.summary) : null);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user]);

  const districts = useMemo(
    () => ["All", ...new Set(reports.map((d) => d.district).filter(Boolean))],
    [reports],
  );

  const filtered = useMemo(() => {
    return reports.filter((d) => {
      const okDist = district === "All" || d.district === district;
      const okCheck = checkinFilter === "All" || d.checkin === checkinFilter;
      return okDist && okCheck;
    });
  }, [reports, district, checkinFilter]);

  function handleExportCsv() {
    const header = ["Date", "Report No", "Site", "Project", "Author", "Check-in", "Status", "Skilled", "Unskilled"];
    const csvLines = [
      header.join(","),
      ...filtered.map((d) =>
        [d.date, d.reportNo, d.site, d.project, d.author, d.checkin, d.siteStatus, d.skilled, d.unskilled]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(","),
      ),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `SiteTrack-DPR-Reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 3000);
  }

  async function openDprPdf(d: DprRowItem) {
    if (user && d.hasPdf) {
      const res = await fetch(`/api/dprs/${encodeURIComponent(d.id)}/pdf`, { cache: "no-store" });
      if (res.ok) {
        const json = (await res.json()) as { signedUrl?: string };
        if (json.signedUrl) window.open(json.signedUrl, "_blank", "noopener,noreferrer");
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Optional AI Daily Summary for Managers (hidden when AI is switched off in Settings) */}
      {aiSummary && (
        <Card className="bg-cream p-5">
          <div className="mb-1.5 flex items-center gap-2">
            <Sparkles size={17} className="text-amber-dark" aria-hidden="true" />
            <h2 className="text-[15px] font-extrabold text-ink">Daily Manager Summary (AI Draft)</h2>
          </div>
          <p className="text-[14px] leading-relaxed text-ink">{aiSummary}</p>
        </Card>
      )}

      {/* Sites with missing DPRs alert card */}
      <Card className="border-2 border-st-critical bg-white p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-st-critical text-ink">
              <AlertTriangle size={20} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-[17px] font-extrabold text-ink">
                Sites with Missing DPRs Today ({missingSites.length})
              </h2>
              <p className="text-[13px] text-muted">Deadline 5:00 pm · follow up with assigned inspector</p>
            </div>
          </div>
        </div>
        {missingSites.length === 0 ? (
          <p className="text-[14px] font-bold text-ink">All active sites have submitted today’s DPR.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {missingSites.map((m) => (
              <div key={m.id} className="rounded-2xl bg-cream p-3.5">
                <p className="font-bold text-ink">{m.site}</p>
                <p className="text-[12px] text-muted">{m.project}</p>
                <p className="mt-1.5 text-[12px] font-bold text-deep-2">
                  Inspector: {m.inspector} · Last DPR {m.lastDpr}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* DPR Reports Table */}
      <Card className="p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[18px] font-extrabold text-ink">Submitted DPR Reports</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by district"
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="min-h-11 rounded-full bg-grey-soft px-4 text-[13px] font-bold text-ink"
            >
              {districts.map((dist) => (
                <option key={dist} value={dist}>
                  {dist === "All" ? "All districts" : dist}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by check-in result"
              value={checkinFilter}
              onChange={(e) => setCheckinFilter(e.target.value)}
              className="min-h-11 rounded-full bg-grey-soft px-4 text-[13px] font-bold text-ink"
            >
              <option value="All">All check-ins</option>
              <option value="Inside geofence">Inside geofence</option>
              <option value="Away from site">Away from site</option>
            </select>
            <Button onClick={handleExportCsv} className="min-h-11 px-4 text-[13px]">
              <Download size={15} aria-hidden="true" />
              {exported ? "Exported CSV ✓" : "Export table"}
            </Button>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No DPRs match these filters"
            description="Reset the district or check-in filter to view all submitted daily reports."
            actionLabel="Reset filters"
            onAction={() => {
              setDistrict("All");
              setCheckinFilter("All");
            }}
          />
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b-2 border-grey-soft text-[12px] font-bold uppercase text-muted">
                <th className="py-3 pr-4">Date &amp; No.</th>
                <th className="px-4 py-3">Site</th>
                <th className="px-4 py-3">Author</th>
                <th className="px-4 py-3">Check-in</th>
                <th className="px-4 py-3">Site status</th>
                <th className="px-4 py-3 text-right">Skilled</th>
                <th className="px-4 py-3 text-right">Unskilled</th>
                <th className="py-3 pl-4 text-right">PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-grey-soft">
              {filtered.map((d) => (
                <tr key={d.id} className="hover:bg-cream/60">
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-ink">{d.reportNo}</p>
                    <p className="text-[12px] text-muted">{d.date}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-ink">{d.site}</p>
                    <p className="text-[12px] text-muted">{d.project}</p>
                  </td>
                  <td className="px-4 py-3.5 text-ink">{d.author}</td>
                  <td className="px-4 py-3.5">
                    <Tag tone={d.checkin === "Inside geofence" ? "green" : "red"}>{d.checkin}</Tag>
                  </td>
                  <td className="px-4 py-3.5">
                    <Tag tone={d.siteStatus === "Working" ? "green" : "amber"}>{d.siteStatus}</Tag>
                  </td>
                  <td className="px-4 py-3.5 text-right font-extrabold text-ink">{d.skilled}</td>
                  <td className="px-4 py-3.5 text-right font-extrabold text-ink">{d.unskilled}</td>
                  <td className="py-3.5 pl-4 text-right">
                    {user && d.hasPdf ? (
                      <button
                        type="button"
                        onClick={() => void openDprPdf(d)}
                        className="inline-flex min-h-10 items-center gap-1 rounded-full bg-sand px-3 text-[12px] font-bold text-ink"
                      >
                        <FileText size={13} aria-hidden="true" />
                        PDF
                      </button>
                    ) : (
                      <Link
                        href={d.docId ? `/project-data/${d.docId}` : "/project-data"}
                        className="inline-flex min-h-10 items-center gap-1 rounded-full bg-sand px-3 text-[12px] font-bold text-ink"
                      >
                        <FileText size={13} aria-hidden="true" />
                        PDF
                      </Link>
                    )}
                  </td>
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
