"use client";

import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Flag,
  LogOut,
  Phone,
  Plus,
  Settings as SettingsIcon,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import BottomSheet from "@/components/ui/BottomSheet";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import FilterChip from "@/components/ui/FilterChip";
import IconTile from "@/components/ui/IconTile";
import PageHeader from "@/components/ui/PageHeader";
import StatusChip from "@/components/ui/StatusChip";
import {
  activities,
  initialMilestones,
  initialTeam,
  project,
  projectInfoDetails,
  TODAY,
  type MockMilestone,
  type TeamMember,
} from "@/data/mock";
import type { Status } from "@/lib/status";

type MoreTab = "project" | "milestones" | "team" | "settings";

type MilestoneRow = MockMilestone & {
  computedPct?: number;
  computedStatus?: Status;
  overdue?: boolean;
  linkedActivityNames?: string[];
};

function milestoneProgress(m: MilestoneRow): { pct: number; status: Status; overdue: boolean } {
  if (m.computedStatus !== undefined && m.computedPct !== undefined) {
    return {
      pct: m.computedPct,
      status: m.computedStatus,
      overdue: Boolean(m.overdue),
    };
  }
  const linked = activities.filter((a) => m.linkedActivityIds.includes(a.id));
  if (linked.length === 0) return { pct: 0, status: "not_started", overdue: false };
  const avg = linked.reduce((s, a) => s + a.pct, 0) / linked.length;
  const overdue = Date.parse(TODAY) > Date.parse(m.dueDate) && avg < 100;
  const status: Status =
    avg >= 100 ? "completed" : overdue ? "critical" : avg > 0 ? "in_progress" : "not_started";
  return { pct: avg, status, overdue };
}

export default function MoreClient() {
  const router = useRouter();
  const { user, projects: dbProjects, activeProjectId, setActiveProjectId, refresh, signOut } =
    useProject();
  const [tab, setTab] = useState<MoreTab>("project");
  const [toast, setToast] = useState("");

  // Create project sheet (for signed-in Admins)
  const [createProjOpen, setCreateProjOpen] = useState(false);
  const [newProjName, setNewProjName] = useState("");
  const [newProjCode, setNewProjCode] = useState("");
  const [newSiteName, setNewSiteName] = useState("Site 01");

  // Project info state (+ siteId when backed by Supabase)
  const [siteId, setSiteId] = useState<string | undefined>(undefined);
  const [info, setInfo] = useState(projectInfoDetails);

  // Milestones state
  const [milestones, setMilestones] = useState<MilestoneRow[]>(initialMilestones);
  const [addMilestoneOpen, setAddMilestoneOpen] = useState(false);
  const [msTitle, setMsTitle] = useState("");
  const [msDue, setMsDue] = useState("2027-02-15");

  // Team state (+ invite email)
  const [team, setTeam] = useState<TeamMember[]>(initialTeam);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [memEmail, setMemEmail] = useState("");
  const [memName, setMemName] = useState("");
  const [memRole, setMemRole] = useState<TeamMember["role"]>("Site Inspector");
  const [memOrg, setMemOrg] = useState("National Engineering Corp.");
  const [memPhone, setMemPhone] = useState("");
  const [memDuties, setMemDuties] = useState("");

  // Load real project details from Supabase whenever signed in & activeProjectId changes
  useEffect(() => {
    if (!user || !activeProjectId) return;
    let cancelled = false;
    fetch(`/api/projects/${activeProjectId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        const p = data.project;
        const s = data.sites?.[0];
        setSiteId(s?.id);
        setInfo({
          name: p.name ?? "",
          code: p.code ?? "",
          employer: p.employer ?? "",
          consultant: p.consultant ?? "",
          contractor: p.contractor ?? "",
          scope: p.scope ?? "",
          siteAddress: s?.address ?? "",
          lat: s?.lat != null ? String(s.lat) : "",
          lng: s?.lng != null ? String(s.lng) : "",
          geofenceRadiusM: s?.geofence_radius_m ?? 100,
          contractValue: p.contract_value != null ? String(p.contract_value) : "",
          budgetedCost: p.budget != null ? String(p.budget) : "",
          startDate: p.start_date ?? "",
          endDate: p.end_date ?? "",
        });
        if (Array.isArray(data.milestones)) {
          setMilestones(
            data.milestones.map(
              (m: {
                id: string;
                title: string;
                due_date: string;
                linked_activity_ids?: string[];
                computed_pct?: number;
                computed_status?: Status;
                overdue?: boolean;
                linked_activity_names?: string[];
              }) => ({
                id: m.id,
                title: m.title,
                dueDate: m.due_date,
                linkedActivityIds: m.linked_activity_ids ?? [],
                computedPct: m.computed_pct,
                computedStatus: m.computed_status,
                overdue: m.overdue,
                linkedActivityNames: m.linked_activity_names,
              }),
            ),
          );
        }
        if (Array.isArray(data.staff)) {
          setTeam(
            data.staff.map((st: { id: string; name: string; role: string; organisation?: string; phone?: string; duties?: string }) => ({
              id: st.id,
              name: st.name,
              role: (st.role as TeamMember["role"]) || "Site Inspector",
              organisation: st.organisation ?? "",
              phone: st.phone ?? "",
              duties: st.duties ?? "",
            })),
          );
        }
      })
      .catch(() => {
        // Keep current state on transient network error
      });
    return () => {
      cancelled = true;
    };
  }, [user, activeProjectId]);

  // Settings state
  const [notifs, setNotifs] = useState({
    dprMissing: true,
    dprSubmitted: true,
    milestoneOverdue: true,
    activityDelayed: true,
    newNotice: true,
    newRevision: false,
  });

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }

  async function handleCreateProject(e: React.FormEvent) {
    e.preventDefault();
    if (!newProjName.trim()) return;
    const res = await fetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newProjName.trim(),
        code: newProjCode.trim(),
        siteName: newSiteName.trim() || "Main Site",
      }),
    });
    if (res.ok) {
      const json = await res.json();
      await refresh();
      if (json.project?.id) setActiveProjectId(json.project.id);
      setNewProjName("");
      setNewProjCode("");
      setCreateProjOpen(false);
      showToast("Project created and saved to database.");
    } else {
      const err = await res.json().catch(() => ({}));
      showToast(err.error ?? "Could not create project.");
    }
  }

  async function handleSaveProjectInfo(e: React.FormEvent) {
    e.preventDefault();
    if (user && activeProjectId) {
      const res = await fetch(`/api/projects/${activeProjectId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: info.name,
          code: info.code,
          employer: info.employer,
          consultant: info.consultant,
          contractor: info.contractor,
          scope: info.scope,
          contract_value: info.contractValue,
          budget: info.budgetedCost,
          start_date: info.startDate,
          end_date: info.endDate,
          site: {
            id: siteId,
            address: info.siteAddress,
            lat: info.lat ? Number(info.lat) : null,
            lng: info.lng ? Number(info.lng) : null,
            geofence_radius_m: info.geofenceRadiusM,
          },
        }),
      });
      if (res.ok) {
        await refresh();
        showToast("Project info saved to database.");
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error ?? "Could not save project info.");
      }
      return;
    }
    showToast("Project info saved (demo mode — sign in to save to database).");
  }

  async function handleAddMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!msTitle.trim()) return;
    if (user && activeProjectId) {
      const res = await fetch(`/api/projects/${activeProjectId}/milestones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: msTitle.trim(), due_date: msDue }),
      });
      if (res.ok) {
        const json = await res.json();
        setMilestones((prev) => [
          ...prev,
          { id: json.milestone.id, title: json.milestone.title, dueDate: json.milestone.due_date, linkedActivityIds: [] },
        ]);
        setMsTitle("");
        setAddMilestoneOpen(false);
        showToast("Milestone saved to database.");
      }
      return;
    }
    setMilestones((prev) => [
      ...prev,
      {
        id: `m-${Date.now()}`,
        title: msTitle.trim(),
        dueDate: msDue,
        linkedActivityIds: ["a5"],
      },
    ]);
    setMsTitle("");
    setAddMilestoneOpen(false);
    showToast("Milestone added.");
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!memName.trim() && !memEmail.trim()) return;
    if (user && activeProjectId) {
      const dbRole =
        memRole === "Admin / PM" ? "admin" : memRole === "Viewer" ? "viewer" : "consultant";
      const res = await fetch(`/api/projects/${activeProjectId}/team`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: memEmail.trim() || undefined,
          name: memName.trim() || memEmail.split("@")[0],
          role: dbRole,
          organisation: memOrg.trim(),
          phone: memPhone.trim(),
          duties: memDuties.trim(),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        if (json.staff) {
          setTeam((prev) => [
            ...prev,
            {
              id: json.staff.id,
              name: json.staff.name,
              role: memRole,
              organisation: json.staff.organisation ?? "",
              phone: json.staff.phone ?? "",
              duties: json.staff.duties ?? "",
            },
          ]);
        }
        setMemEmail("");
        setMemName("");
        setMemPhone("");
        setMemDuties("");
        setAddMemberOpen(false);
        showToast(memEmail.trim() ? `Invited ${memEmail.trim()} & saved to database.` : "Team member saved.");
      }
      return;
    }
    setTeam((prev) => [
      ...prev,
      {
        id: `t-${Date.now()}`,
        name: memName.trim() || memEmail.split("@")[0],
        role: memRole,
        organisation: memOrg.trim() || "Consultant",
        phone: memPhone.trim() || "+92 300 0000000",
        duties: memDuties.trim() || "Site supervision",
      },
    ]);
    setMemEmail("");
    setMemName("");
    setMemPhone("");
    setMemDuties("");
    setAddMemberOpen(false);
    showToast("Team member added.");
  }

  function handleExportData() {
    const payload = JSON.stringify({ project: info, milestones, team }, null, 2);
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sitetrack-project-export.json";
    a.click();
    URL.revokeObjectURL(url);
    showToast("Exported project data as JSON.");
  }

  return (
    <>
      <PageHeader title="More" />

      {/* Account & Project Switcher card (B2) */}
      <Card className="mb-4 p-4">
        {user ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[14px] font-extrabold text-ink">{user.name}</p>
                <p className="text-[12px] text-muted">
                  {user.email} · {user.role.toUpperCase()}
                </p>
              </div>
              {user.role === "admin" && (
                <button
                  type="button"
                  onClick={() => setCreateProjOpen(true)}
                  className="inline-flex min-h-10 items-center gap-1 rounded-full bg-sand px-3.5 text-[12px] font-bold text-ink"
                >
                  <Plus size={14} aria-hidden="true" />
                  New project
                </button>
              )}
            </div>
            {dbProjects.length > 0 && (
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-muted">Active project</span>
                <select
                  value={activeProjectId ?? ""}
                  onChange={(e) => setActiveProjectId(e.target.value)}
                  className="min-h-11 w-full rounded-2xl bg-grey-soft px-3.5 text-[14px] font-bold text-ink"
                >
                  {dbProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[15px] font-extrabold text-ink">Demo mode</p>
              <p className="text-[12px] text-muted">Sign in to save projects &amp; invite your team</p>
            </div>
            <Link
              href="/login"
              className="inline-flex min-h-11 items-center rounded-full bg-ink px-4 text-[13px] font-bold text-white"
            >
              Sign in
            </Link>
          </div>
        )}
      </Card>

      {/* Prominent BOQ Import shortcut card (SPEC S6) */}
      <Link
        href="/more/boq-import"
        className="mb-5 flex min-h-[78px] items-center gap-3.5 rounded-[24px] bg-orange-grad p-4 text-ink shadow-[0_8px_22px_rgba(214,128,60,0.22)]"
      >
        <IconTile icon={FileSpreadsheet} className="h-12 w-12" />
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-extrabold leading-tight">Import BOQ</p>
          <p className="mt-0.5 text-[13px] font-bold text-ink/80">
            Excel, PDF or Photo · review &amp; confirm
          </p>
        </div>
        <ChevronRight size={22} aria-hidden="true" />
      </Link>

      {/* 4 section tabs from SPEC S5.5 */}
      <div
        role="tablist"
        aria-label="More sections"
        className="no-scrollbar -mx-5 mb-5 flex gap-2 overflow-x-auto px-5 pb-1"
      >
        <FilterChip label="Project info" selected={tab === "project"} onClick={() => setTab("project")} />
        <FilterChip label="Milestones" selected={tab === "milestones"} onClick={() => setTab("milestones")} />
        <FilterChip label="Team" selected={tab === "team"} onClick={() => setTab("team")} />
        <FilterChip label="Settings" selected={tab === "settings"} onClick={() => setTab("settings")} />
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="mb-4 rounded-2xl bg-ink px-4 py-3 text-[14px] font-bold text-white"
        >
          {toast}
        </div>
      )}

      {/* 1. Project info */}
      {tab === "project" && (
        <Card className="p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <IconTile icon={Building2} tone="sand" />
            <div>
              <h2 className="text-[18px] font-bold leading-tight">Project info</h2>
              <p className="text-[13px] text-muted">{info.code}</p>
            </div>
          </div>

          <form onSubmit={handleSaveProjectInfo} className="space-y-3.5">
            {(
              [
                ["name", "Project name"],
                ["code", "Project code"],
                ["employer", "Employer"],
                ["consultant", "Consultant"],
                ["contractor", "Contractor"],
                ["scope", "Scope of work"],
                ["siteAddress", "Site address"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">{label}</span>
                <input
                  type="text"
                  value={info[key]}
                  onChange={(e) => setInfo((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-4 text-[14px] font-bold text-ink"
                />
              </label>
            ))}

            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-muted">Latitude</span>
                <input
                  type="text"
                  value={info.lat}
                  onChange={(e) => setInfo((prev) => ({ ...prev, lat: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-3 text-[14px] font-bold text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-muted">Longitude</span>
                <input
                  type="text"
                  value={info.lng}
                  onChange={(e) => setInfo((prev) => ({ ...prev, lng: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-3 text-[14px] font-bold text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] font-bold text-muted">Geofence (m)</span>
                <input
                  type="number"
                  min="25"
                  value={info.geofenceRadiusM}
                  onChange={(e) =>
                    setInfo((prev) => ({ ...prev, geofenceRadiusM: Number(e.target.value) || 100 }))
                  }
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-3 text-[14px] font-bold text-ink"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Contract value (Rs)</span>
                <input
                  type="text"
                  value={info.contractValue}
                  onChange={(e) => setInfo((prev) => ({ ...prev, contractValue: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-4 text-[14px] font-bold text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Budgeted cost (Rs)</span>
                <input
                  type="text"
                  value={info.budgetedCost}
                  onChange={(e) => setInfo((prev) => ({ ...prev, budgetedCost: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-4 text-[14px] font-bold text-ink"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">Start date</span>
                <input
                  type="date"
                  value={info.startDate}
                  onChange={(e) => setInfo((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-3 text-[14px] font-bold text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[13px] font-bold text-muted">End date</span>
                <input
                  type="date"
                  value={info.endDate}
                  onChange={(e) => setInfo((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="min-h-12 w-full rounded-2xl bg-grey-soft/80 px-3 text-[14px] font-bold text-ink"
                />
              </label>
            </div>

            <Button type="submit" className="mt-2 w-full">
              Save project info
            </Button>
          </form>
        </Card>
      )}

      {/* 2. Milestones */}
      {tab === "milestones" && (
        <section aria-label="Milestones" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Flag size={18} aria-hidden="true" />
              <h2 className="text-[18px] font-bold">Milestones</h2>
            </div>
            <button
              type="button"
              onClick={() => setAddMilestoneOpen(true)}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
            >
              <Plus size={15} aria-hidden="true" />
              Add milestone
            </button>
          </div>

          {milestones.map((m) => {
            const mp = milestoneProgress(m);
            const linkedNames =
              m.linkedActivityNames && m.linkedActivityNames.length > 0
                ? m.linkedActivityNames.join(", ")
                : activities
                    .filter((a) => m.linkedActivityIds.includes(a.id))
                    .map((a) => a.name)
                    .join(", ");
            return (
              <Card
                key={m.id}
                className={`p-4 ${mp.overdue ? "ring-2 ring-deep-2/60" : ""}`}
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[16px] font-bold leading-snug text-ink">{m.title}</p>
                    <p className="mt-0.5 text-[13px] text-muted">Due {m.dueDate}</p>
                  </div>
                  <StatusChip status={mp.status} />
                </div>
                {mp.overdue && (
                  <p className="mb-2 flex items-center gap-1.5 text-[12px] font-bold text-deep-2">
                    <AlertTriangle size={14} aria-hidden="true" />
                    Overdue · {mp.pct.toFixed(0)}% complete
                  </p>
                )}
                <p className="text-[12px] text-muted">
                  Linked: {linkedNames || "None"} ({mp.pct.toFixed(0)}%)
                </p>
              </Card>
            );
          })}
        </section>
      )}

      {/* 3. Team */}
      {tab === "team" && (
        <section aria-label="Team" className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users size={18} aria-hidden="true" />
              <h2 className="text-[18px] font-bold">Team ({team.length})</h2>
            </div>
            <button
              type="button"
              onClick={() => setAddMemberOpen(true)}
              className="inline-flex min-h-11 items-center gap-1 rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_12px_rgba(214,128,60,0.12)]"
            >
              <Plus size={15} aria-hidden="true" />
              Add member
            </button>
          </div>

          {team.map((member) => (
            <Card key={member.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-bold text-ink">{member.name}</p>
                  <p className="text-[13px] font-bold text-amber-dark">
                    {member.role} · {member.organisation}
                  </p>
                  <p className="mt-1.5 text-[13px] leading-snug text-muted">{member.duties}</p>
                </div>
                <a
                  href={`tel:${member.phone.replace(/\s+/g, "")}`}
                  aria-label={`Call ${member.name}`}
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-ink"
                >
                  <Phone size={20} aria-hidden="true" />
                </a>
              </div>
            </Card>
          ))}
        </section>
      )}

      {/* 4. Settings */}
      {tab === "settings" && (
        <section aria-label="Settings" className="space-y-4">
          <Card className="flex items-center gap-3.5 p-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink text-[16px] font-extrabold text-white">
              {project.user.initials}
            </span>
            <div>
              <p className="text-[16px] font-bold text-ink">{project.user.name}</p>
              <p className="text-[13px] text-muted">Consultant (RE) · English (v1)</p>
            </div>
          </Card>

          <Card className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <SettingsIcon size={18} aria-hidden="true" />
              <h2 className="text-[17px] font-bold">Notifications</h2>
            </div>
            <div className="divide-y divide-grey-soft">
              {(
                [
                  ["dprMissing", "DPR missing by 5:00 pm"],
                  ["dprSubmitted", "DPR submitted"],
                  ["milestoneOverdue", "Milestone overdue"],
                  ["activityDelayed", "Activity became Delayed or Critical"],
                  ["newNotice", "New notice to contractor"],
                  ["newRevision", "New document revision uploaded"],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex min-h-12 cursor-pointer items-center justify-between gap-3 py-2"
                >
                  <span className="text-[14px] font-medium text-ink">{label}</span>
                  <input
                    type="checkbox"
                    checked={notifs[key]}
                    onChange={(e) =>
                      setNotifs((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="h-5 w-5 accent-orange-2"
                  />
                </label>
              ))}
            </div>
          </Card>

          <div className="space-y-3">
            <Button variant="white" onClick={handleExportData} className="w-full shadow-[0_6px_16px_rgba(214,128,60,0.12)]">
              <Download size={18} aria-hidden="true" />
              Export project data
            </Button>
            <Button
              variant="dark"
              onClick={async () => {
                if (user) {
                  await signOut();
                  router.push("/login");
                } else {
                  router.push("/login");
                }
              }}
              className="w-full"
            >
              <LogOut size={18} aria-hidden="true" />
              {user ? "Sign out" : "Sign in / Create account"}
            </Button>
          </div>
        </section>
      )}

      {/* Add milestone sheet */}
      <BottomSheet
        open={addMilestoneOpen}
        title="Add milestone"
        onClose={() => setAddMilestoneOpen(false)}
      >
        <form onSubmit={handleAddMilestone} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Title *</span>
            <input
              type="text"
              value={msTitle}
              onChange={(e) => setMsTitle(e.target.value)}
              placeholder="e.g. External plaster complete"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Due date</span>
            <input
              type="date"
              value={msDue}
              onChange={(e) => setMsDue(e.target.value)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <Button type="submit" className="w-full">
            <CheckCircle2 size={18} aria-hidden="true" />
            Save milestone
          </Button>
        </form>
      </BottomSheet>

      {/* Add team member / invite colleague sheet */}
      <BottomSheet
        open={addMemberOpen}
        title="Invite colleague / Add member"
        onClose={() => setAddMemberOpen(false)}
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Colleague email (to invite)</span>
            <input
              type="email"
              value={memEmail}
              onChange={(e) => setMemEmail(e.target.value)}
              placeholder="colleague@company.com"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Name *</span>
            <input
              type="text"
              value={memName}
              onChange={(e) => setMemName(e.target.value)}
              placeholder="e.g. Engr. Kamran Ali"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Role</span>
            <select
              value={memRole}
              onChange={(e) => setMemRole(e.target.value as TeamMember["role"])}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            >
              <option value="Admin / PM">Admin / PM</option>
              <option value="Consultant (RE)">Consultant (RE)</option>
              <option value="Site Inspector">Site Inspector</option>
              <option value="Viewer">Viewer</option>
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Organisation</span>
            <input
              type="text"
              value={memOrg}
              onChange={(e) => setMemOrg(e.target.value)}
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Phone</span>
            <input
              type="tel"
              value={memPhone}
              onChange={(e) => setMemPhone(e.target.value)}
              placeholder="+92 300 0000000"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Assigned duties</span>
            <input
              type="text"
              value={memDuties}
              onChange={(e) => setMemDuties(e.target.value)}
              placeholder="e.g. Concrete quality checks"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <Button type="submit" className="w-full">
            Save member
          </Button>
        </form>
      </BottomSheet>

      {/* Create project sheet */}
      <BottomSheet
        open={createProjOpen}
        title="Create new project"
        onClose={() => setCreateProjOpen(false)}
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Project name *</span>
            <input
              type="text"
              required
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              placeholder="e.g. Secondary School Block B"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Project code</span>
            <input
              type="text"
              value={newProjCode}
              onChange={(e) => setNewProjCode(e.target.value)}
              placeholder="e.g. KP-HCIP-P12"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[14px] font-bold text-ink">Primary site name</span>
            <input
              type="text"
              value={newSiteName}
              onChange={(e) => setNewSiteName(e.target.value)}
              placeholder="Site 01"
              className="min-h-12 w-full rounded-2xl bg-white px-4 text-[15px] text-ink"
            />
          </label>
          <Button type="submit" className="w-full">
            Create project
          </Button>
        </form>
      </BottomSheet>
    </>
  );
}
