"use client";

import { Building2, CheckCircle2, FolderPlus, Upload, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Logo from "@/components/ui/Logo";

export default function OnboardingPage() {
  const router = useRouter();
  const { refresh } = useProject();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Step 1: Organisation & Logo
  const [orgName, setOrgName] = useState("");
  const [geofenceM, setGeofenceM] = useState(100);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  // Step 2: First Project & Site
  const [projName, setProjName] = useState("");
  const [projCode, setProjCode] = useState("");
  const [siteName, setSiteName] = useState("Site 01");
  const [createdProjectId, setCreatedProjectId] = useState<string | null>(null);

  // Step 3: Invite Team
  const [inviteEmails, setInviteEmails] = useState("");
  const [inviteRole, setInviteRole] = useState<"consultant" | "admin" | "viewer">("consultant");

  async function handleStep1(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (orgName.trim()) {
        const res = await fetch("/api/organisation", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: orgName.trim(),
            default_geofence_radius_m: geofenceM,
          }),
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setError(j.error ?? "Could not save organisation.");
          return;
        }
      }
      if (logoFile) {
        const fd = new FormData();
        fd.append("kind", "logo");
        fd.append("file", logoFile);
        await fetch("/api/organisation", { method: "POST", body: fd });
      }
      setStep(2);
    } finally {
      setSaving(false);
    }
  }

  async function handleStep2(e: React.FormEvent) {
    e.preventDefault();
    if (!projName.trim()) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: projName.trim(),
          code: projCode.trim() || undefined,
          siteName: siteName.trim() || "Main Site",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Could not create project.");
        return;
      }
      setCreatedProjectId(json.project?.id ?? null);
      await refresh();
      setStep(3);
    } finally {
      setSaving(false);
    }
  }

  async function handleStep3(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const emails = inviteEmails
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter((s) => s.includes("@"));
      for (const email of emails) {
        await fetch("/api/organisation/team", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            role: inviteRole,
            projectId: createdProjectId ?? undefined,
          }),
        });
      }
      await refresh();
      router.push("/");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-[460px] py-4">
      <div className="mb-5 flex justify-center">
        <Logo />
      </div>

      {/* Step progress indicator */}
      <div className="mb-4 flex items-center justify-center gap-2 text-[12px] font-extrabold">
        <span className={`rounded-full px-3 py-1 ${step >= 1 ? "bg-ink text-white" : "bg-white text-muted"}`}>
          1. Organisation
        </span>
        <span className={`rounded-full px-3 py-1 ${step >= 2 ? "bg-ink text-white" : "bg-white text-muted"}`}>
          2. First Project
        </span>
        <span className={`rounded-full px-3 py-1 ${step >= 3 ? "bg-ink text-white" : "bg-white text-muted"}`}>
          3. Invite Team
        </span>
      </div>

      <Card className="p-6">
        {error && (
          <div role="alert" className="mb-4 rounded-2xl bg-st-critical p-3 text-[13px] font-bold text-ink">
            {error}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleStep1} className="space-y-4">
            <div className="flex items-center gap-2">
              <Building2 size={20} aria-hidden="true" />
              <h1 className="text-[20px] font-extrabold text-ink">Set up your organisation</h1>
            </div>
            <p className="text-[13px] text-muted">
              Your company name and logo appear on Daily Progress Report PDFs and progress exports.
            </p>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Organisation name *</span>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Armaco Engineering Consultants"
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Organisation logo (optional, PNG/JPG)</span>
              <div className="flex items-center gap-3 rounded-2xl bg-grey-soft/80 px-4 py-3">
                <Upload size={16} aria-hidden="true" className="text-muted" />
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                  className="w-full text-[13px] text-ink"
                />
              </div>
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Default site geofence radius (metres)</span>
              <input
                type="number"
                min="25"
                value={geofenceM}
                onChange={(e) => setGeofenceM(Number(e.target.value) || 100)}
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
              />
            </label>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? "Saving…" : "Continue to First Project"}
            </Button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleStep2} className="space-y-4">
            <div className="flex items-center gap-2">
              <FolderPlus size={20} aria-hidden="true" />
              <h1 className="text-[20px] font-extrabold text-ink">Create your first project</h1>
            </div>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Project name *</span>
              <input
                type="text"
                required
                value={projName}
                onChange={(e) => setProjName(e.target.value)}
                placeholder="Primary School Reconstruction"
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Project code</span>
                <input
                  type="text"
                  value={projCode}
                  onChange={(e) => setProjCode(e.target.value)}
                  placeholder="PSR-12"
                  className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Primary site *</span>
                <input
                  type="text"
                  required
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                  placeholder="Site 12 · Nowshera"
                  className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
                />
              </label>
            </div>
            <Button type="submit" disabled={saving} className="w-full">
              {saving ? "Creating project…" : "Continue to Invite Team"}
            </Button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={handleStep3} className="space-y-4">
            <div className="flex items-center gap-2">
              <Users size={20} aria-hidden="true" />
              <h1 className="text-[20px] font-extrabold text-ink">Invite your site team</h1>
            </div>
            <p className="text-[13px] text-muted">
              Enter colleague email addresses (one per line or comma-separated). You can also skip and invite later.
            </p>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Colleague emails (optional)</span>
              <textarea
                rows={3}
                value={inviteEmails}
                onChange={(e) => setInviteEmails(e.target.value)}
                placeholder="re@company.com, inspector@company.com"
                className="w-full rounded-2xl bg-grey-soft p-3 text-[14px] text-ink"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[13px] font-bold text-muted">Role for invited colleagues</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as "consultant" | "admin" | "viewer")}
                className="min-h-12 w-full rounded-2xl bg-grey-soft px-4 text-[14px] font-bold text-ink"
              >
                <option value="consultant">Consultant / Site Inspector</option>
                <option value="admin">Admin / Project Manager</option>
                <option value="viewer">Viewer (Read-only)</option>
              </select>
            </label>
            <Button type="submit" disabled={saving} className="w-full">
              <CheckCircle2 size={18} aria-hidden="true" />
              {saving ? "Finishing setup…" : "Finish & Open SiteTrack"}
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
