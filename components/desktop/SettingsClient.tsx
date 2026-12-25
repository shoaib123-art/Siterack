"use client";

import Image from "next/image";
import { Bell, Sparkles, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { DEFAULT_NOTIFICATION_PREFS, type NotificationPrefs } from "@/lib/notifications";

export default function SettingsClient() {
  const { user } = useProject();
  const [orgName, setOrgName] = useState("National Engineering Corporation (Consultant)");
  const [logoSrc, setLogoSrc] = useState("/icons/icon-192.png");
  const [delayedPts, setDelayedPts] = useState(10);
  const [criticalPts, setCriticalPts] = useState(20);
  const [geofenceM, setGeofenceM] = useState(100);
  const [aiEnabled, setAiEnabled] = useState(true);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [dprTemplate, setDprTemplate] = useState("Armaco-DPR-Company-Format.pdf");
  const [saved, setSaved] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const templateInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/organisation", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.organisation || cancelled) return;
        const o = data.organisation;
        setOrgName(o.name ?? "");
        setDelayedPts(Number(o.delay_threshold_pct ?? 10));
        setCriticalPts(Number(o.critical_threshold_pct ?? 20));
        setGeofenceM(Number(o.default_geofence_m ?? 100));
        setAiEnabled(o.ai_enabled !== false);
        if (o.dpr_template_path) {
          const parts = String(o.dpr_template_path).split("/");
          setDprTemplate(parts[parts.length - 1] || "DPR-Template.pdf");
        }
        if (data.logoSignedUrl) setLogoSrc(data.logoSignedUrl);
      })
      .catch(() => {});

    fetch("/api/notifications/preferences", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.prefs || cancelled) return;
        setNotifPrefs(data.prefs as NotificationPrefs);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg("");
    if (user) {
      const res = await fetch("/api/organisation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: orgName,
          delay_threshold_pct: delayedPts,
          critical_threshold_pct: criticalPts,
          default_geofence_radius_m: geofenceM,
          ai_enabled: aiEnabled,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setStatusMsg(err.error ?? "Could not save settings.");
        return;
      }
      await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notifPrefs),
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  async function handleFileUpload(kind: "logo" | "dpr_template", file: File) {
    if (!user) {
      setStatusMsg("Sign in as Admin to upload organisation branding files.");
      return;
    }
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);
    const res = await fetch("/api/organisation", { method: "POST", body: fd });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setStatusMsg(json.error ?? "Upload failed.");
      return;
    }
    if (kind === "logo") {
      setLogoSrc(URL.createObjectURL(file));
      setStatusMsg("Organisation logo updated (will appear on new DPR PDFs).");
    } else {
      setDprTemplate(json.fileName || file.name);
      setStatusMsg("DPR PDF company template uploaded.");
    }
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
          <div className="flex items-center justify-between gap-4 rounded-2xl bg-cream p-4">
            <div className="flex items-center gap-4">
              <Image
                src={logoSrc}
                alt="Organisation logo"
                width={56}
                height={56}
                unoptimized
                className="h-14 w-14 rounded-2xl object-cover"
              />
              <div>
                <p className="font-bold text-ink">Organisation logo active</p>
                <p className="text-[12px] text-muted">Appears on DPR and weekly/monthly report PDFs</p>
              </div>
            </div>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload("logo", f);
              }}
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-sand px-4 text-[13px] font-bold text-ink"
            >
              <Upload size={15} aria-hidden="true" />
              Change
            </button>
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
            <input
              ref={templateInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload("dpr_template", f);
              }}
            />
            <button
              type="button"
              onClick={() => templateInputRef.current?.click()}
              className="inline-flex min-h-12 items-center gap-1.5 rounded-full bg-sand px-4 text-[13px] font-bold text-ink"
            >
              <Upload size={15} aria-hidden="true" />
              Upload
            </button>
          </div>
        </label>
        {statusMsg && <p className="text-[13px] font-bold text-amber-dark">{statusMsg}</p>}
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

          {/* Optional AI switch per organisation (SPEC S15) */}
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-cream p-3.5">
            <div className="flex items-start gap-2.5">
              <Sparkles size={18} className="mt-0.5 shrink-0 text-amber-dark" aria-hidden="true" />
              <div>
                <p className="text-[14px] font-bold text-ink">Optional AI Features</p>
                <p className="text-[12px] text-muted">
                  DPR text clean-up &amp; daily manager summary (logged, never changes numbers).
                </p>
              </div>
            </div>
            <input
              type="checkbox"
              checked={aiEnabled}
              onChange={(e) => setAiEnabled(e.target.checked)}
              className="h-5 w-5 accent-ink"
            />
          </label>

          {/* Per-user notification switches (SPEC S15) */}
          <div className="rounded-2xl bg-cream p-3.5">
            <div className="mb-2 flex items-center gap-2">
              <Bell size={16} className="text-ink" aria-hidden="true" />
              <p className="text-[14px] font-bold text-ink">My Notification Switches</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[12px] font-bold text-ink">
              {(
                [
                  ["missing_dpr", "Missing DPR"],
                  ["dpr_submitted", "DPR submitted"],
                  ["dpr_away", "Away from site"],
                  ["overdue_milestone", "Overdue milestone"],
                  ["delayed_activity", "Delayed / Critical"],
                  ["notice_alert", "Notices"],
                  ["doc_revision", "New doc revision"],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={notifPrefs[key]}
                    onChange={(e) =>
                      setNotifPrefs((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-4 w-4 accent-ink"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <Button type="submit" className="w-full">
          {saved ? "Settings saved ✓" : "Save organisation settings"}
        </Button>
      </Card>
    </form>
  );
}
