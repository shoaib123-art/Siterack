"use client";

import { Plus, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useProject } from "@/components/providers/ProjectProvider";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import EmptyState from "@/components/ui/EmptyState";
import Tag from "@/components/ui/Tag";
import { initialTeam, type TeamMember } from "@/data/mock";

type ManagedMember = TeamMember & { disabled?: boolean; site: string; isDbUser?: boolean };

function dbRoleToLabel(r: string): TeamMember["role"] {
  if (r === "admin") return "Admin / PM";
  if (r === "viewer") return "Viewer";
  return "Consultant (RE)";
}

function labelToDbRole(r: TeamMember["role"]): "admin" | "consultant" | "viewer" {
  if (r === "Admin / PM") return "admin";
  if (r === "Viewer") return "viewer";
  return "consultant";
}

export default function TeamClient() {
  const { user, activeProjectId } = useProject();
  const [members, setMembers] = useState<ManagedMember[]>(() =>
    initialTeam.map((m, i) => ({
      ...m,
      site: i === 0 ? "All sites" : "Site 12 · Nowshera",
    })),
  );
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<TeamMember["role"]>("Site Inspector");
  const [toast, setToast] = useState("");
  const [memberToToggle, setMemberToToggle] = useState<ManagedMember | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/organisation/team", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        const dbUsers: ManagedMember[] = (data.users ?? []).map(
          (u: { id: string; name?: string; email: string; role: string; phone?: string; disabled?: boolean }) => ({
            id: u.id,
            name: u.name || u.email.split("@")[0],
            role: dbRoleToLabel(u.role),
            organisation: u.email,
            phone: u.phone || "No phone set",
            duties: u.role === "admin" ? "Organisation Admin" : "Project supervision",
            site: "Organisation member",
            disabled: Boolean(u.disabled),
            isDbUser: true,
          }),
        );
        const pendingInvites: ManagedMember[] = (data.invitations ?? []).map(
          (inv: { id: string; email: string; role: string }) => ({
            id: inv.id,
            name: inv.email.split("@")[0],
            role: dbRoleToLabel(inv.role),
            organisation: inv.email,
            phone: "Pending sign-up",
            duties: "Invited via email (pending acceptance)",
            site: "Invited",
            disabled: false,
            isDbUser: false,
          }),
        );
        setMembers([...dbUsers, ...pendingInvites]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    if (user) {
      const res = await fetch("/api/organisation/team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail.trim(),
          role: labelToDbRole(inviteRole),
          projectId: activeProjectId ?? undefined,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast(json.error ?? "Could not send invitation.");
        return;
      }
    }
    setMembers((prev) => [
      ...prev,
      {
        id: `tm-${Date.now()}`,
        name: inviteEmail.split("@")[0],
        role: inviteRole,
        organisation: inviteEmail.trim(),
        phone: "Pending sign-up",
        duties: "Invited via email (pending acceptance)",
        site: "Invited",
      },
    ]);
    setToast(`Invitation recorded for ${inviteEmail.trim()}.`);
    setInviteEmail("");
    setTimeout(() => setToast(""), 3500);
  }

  async function updateMember(m: ManagedMember, patch: { role?: TeamMember["role"]; disabled?: boolean }) {
    if (user && m.isDbUser) {
      const res = await fetch("/api/organisation/team", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: m.id,
          role: patch.role ? labelToDbRole(patch.role) : undefined,
          disabled: patch.disabled,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setToast(err.error ?? "Could not update user.");
        return;
      }
    }
    setMembers((prev) => prev.map((x) => (x.id === m.id ? { ...x, ...patch } : x)));
  }

  return (
    <div className="space-y-6">
      <Card className="p-6">
        <h2 className="mb-3 text-[18px] font-extrabold text-ink">Invite a Colleague</h2>
        <form onSubmit={handleInvite} className="flex flex-wrap items-center gap-3">
          <input
            type="email"
            required
            aria-label="Colleague email"
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            placeholder="engineer@company.com"
            className="min-h-12 min-w-[240px] flex-1 rounded-full bg-grey-soft px-5 text-[14px] text-ink"
          />
          <select
            aria-label="Role"
            value={inviteRole}
            onChange={(e) => setInviteRole(e.target.value as TeamMember["role"])}
            className="min-h-12 rounded-full bg-grey-soft px-4 text-[14px] font-bold text-ink"
          >
            <option value="Admin / PM">Admin / PM</option>
            <option value="Consultant (RE)">Consultant (RE)</option>
            <option value="Site Inspector">Site Inspector</option>
            <option value="Viewer">Viewer</option>
          </select>
          <Button type="submit">
            <Plus size={17} aria-hidden="true" />
            Invite user
          </Button>
        </form>
        {toast && <p className="mt-3 text-[14px] font-bold text-amber-dark">{toast}</p>}
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-[18px] font-extrabold text-ink">Team Members ({members.length})</h2>
        {members.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No team members yet"
            description="Invite your resident engineer or site inspector using the form above."
          />
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b-2 border-grey-soft text-[12px] font-bold uppercase text-muted">
                <th className="py-3 pr-4">Name &amp; Organisation</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Assigned Site &amp; Duties</th>
                <th className="px-4 py-3">Status</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-grey-soft">
              {members.map((m) => (
                <tr key={m.id} className={m.disabled ? "opacity-55" : ""}>
                  <td className="py-3.5 pr-4">
                    <p className="font-bold text-ink">{m.name}</p>
                    <p className="text-[12px] text-muted">{m.organisation} · {m.phone}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      aria-label={`Role for ${m.name}`}
                      value={m.role}
                      onChange={(e) =>
                        void updateMember(m, { role: e.target.value as TeamMember["role"] })
                      }
                      className="min-h-10 rounded-full bg-grey-soft px-3 text-[13px] font-bold text-ink"
                    >
                      <option value="Admin / PM">Admin / PM</option>
                      <option value="Consultant (RE)">Consultant (RE)</option>
                      <option value="Site Inspector">Site Inspector</option>
                      <option value="Viewer">Viewer</option>
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-bold text-ink">{m.site}</p>
                    <p className="text-[12px] text-muted">{m.duties}</p>
                  </td>
                  <td className="px-4 py-3.5">
                    <Tag tone={m.disabled ? "red" : "green"}>{m.disabled ? "Disabled" : "Active"}</Tag>
                  </td>
                  <td className="py-3.5 pl-4 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        if (!m.disabled) {
                          setMemberToToggle(m);
                        } else {
                          void updateMember(m, { disabled: false });
                        }
                      }}
                      className="min-h-10 rounded-full bg-grey-soft px-4 text-[13px] font-bold text-ink"
                    >
                      {m.disabled ? "Enable" : "Disable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(memberToToggle)}
        title="Disable user access?"
        message={
          memberToToggle
            ? `${memberToToggle.name} will no longer be able to open projects until re-enabled.`
            : ""
        }
        confirmLabel="Disable"
        onCancel={() => setMemberToToggle(null)}
        onConfirm={() => {
          if (!memberToToggle) return;
          void updateMember(memberToToggle, { disabled: true });
          setMemberToToggle(null);
        }}
      />
    </div>
  );
}
