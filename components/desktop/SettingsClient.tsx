"use client";

import Image from "next/image";
import { Upload } from "lucide-react";
import { useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";

export default function SettingsClient() {
  const [orgName, setOrgName] = useState("National Engineering Corporation (Consultant)");
  const [delayedPts, setDelayedPts] = useState(10);
  const [criticalPts, setCriticalPts] = useState(20);
  const [geofenceM, setGeofenceM] = useState(100);
  const [dprTemplate, setDprTemplate] = useState("Armaco-DPR-Company-Format.pdf");
  const [saved, setSaved] = useState(false);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card className="space-y-4 p-6">
        <h2 className="text-[18px] font-extrabold text-ink">Organisation Profile &amp; Branding</h2>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-muted">Organisation name (shown on PDFs)</span>
          <input
            type="text"
            value={orgName}
            onChange={(e) => setOrgName(e.target.value)}
            className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
          />
        </label>

        <div>
          <span className="mb-1.5 block text-[13px] font-bold text-muted">Organisation logo</span>
          <div className="flex items-center gap-4 rounded-2xl bg-cream p-4">
            <Image
              src="/icons/icon-192.png"
              alt="Organisation logo"
              width={56}
              height={56}
              className="h-14 w-14 rounded-2xl object-cover"
            />
            <div>
              <p className="font-bold text-ink">SiteTrack logo active</p>
              <p className="text-[12px] text-muted">Appears on DPR and weekly/monthly report PDFs</p>
            </div>
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[13px] font-bold text-muted">DPR PDF company template</span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={dprTemplate}
              onChange={(e) => setDprTemplate(e.target.value)}
              className="min-h-12 flex-1 rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
            />
            <span className="inline-flex min-h-12 items-center gap-1.5 rounded-full bg-sand px-4 text-[13px] font-bold text-ink">
              <Upload size={15} aria-hidden="true" />
              Upload
            </span>
          </div>
        </label>
      </Card>

      <Card className="flex flex-col justify-between space-y-4 p-6">
        <div className="space-y-4">
          <h2 className="text-[18px] font-extrabold text-ink">Supervision Rules</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-bold text-muted">Delayed threshold (% pts)</span>
              <input
                type="number"
                min="1"
                value={delayedPts}
                onChange={(e) => setDelayedPts(Number(e.target.value) || 10)}
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[15px] font-extrabold text-ink"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-[13px] font-bold text-muted">Critical threshold (% pts)</span>
              <input
                type="number"
                min="1"
                value={criticalPts}
                onChange={(e) => setCriticalPts(Number(e.target.value) || 20)}
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[15px] font-extrabold text-ink"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-[13px] font-bold text-muted">Default site geofence radius (metres)</span>
            <input
              type="number"
              min="25"
              value={geofenceM}
              onChange={(e) => setGeofenceM(Number(e.target.value) || 100)}
              className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[15px] font-extrabold text-ink"
            />
          </label>
        </div>

        <Button type="submit" className="w-full">
          {saved ? "Settings saved ✓" : "Save organisation settings"}
        </Button>
      </Card>
    </form>
  );
}
