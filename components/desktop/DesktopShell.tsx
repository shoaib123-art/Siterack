"use client";

import {
  BarChart3,
  Bell,
  ClipboardList,
  Download,
  FileBarChart2,
  Folder,
  FolderKanban,
  LayoutDashboard,
  Search,
  Settings,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import BottomBar from "@/components/ui/BottomBar";
import Logo from "@/components/ui/Logo";
import OfflineBanner from "@/components/ui/OfflineBanner";
import { useProject } from "@/components/providers/ProjectProvider";
import { documents, portfolioProjects, project } from "@/data/mock";

const MAIN_NAV = [
  { href: "/dashboard", match: ["/", "/dashboard"], label: "Dashboard", Icon: LayoutDashboard },
  { href: "/projects", match: ["/projects"], label: "Projects", Icon: FolderKanban },
  {
    href: "/project-data",
    match: ["/project-data"],
    label: "Project Data",
    Icon: Folder,
    badge: String(documents.length),
  },
  { href: "/progress", match: ["/progress"], label: "Progress", Icon: BarChart3 },
  { href: "/dpr-reports", match: ["/dpr-reports"], label: "DPR Reports", Icon: ClipboardList },
];

const MGMT_NAV = [
  { href: "/team", match: ["/team"], label: "Team", Icon: Users },
  { href: "/reports", match: ["/reports"], label: "Reports", Icon: FileBarChart2 },
];

const OTHER_NAV = [
  { href: "/settings", match: ["/settings"], label: "Settings", Icon: Settings },
  { href: "/dpr", match: ["/dpr"], label: "Today’s DPR", Icon: ClipboardList },
];

const PAGE_TITLES: Record<string, string> = {
  "/": "Portfolio Dashboard",
  "/dashboard": "Portfolio Dashboard",
  "/projects": "Project Dashboard",
  "/project-data": "Project Data",
  "/progress": "Progress Tracking Sheet",
  "/dpr-reports": "DPR Reports",
  "/team": "Team & Roles",
  "/reports": "Reports & Exports",
  "/settings": "Organisation Settings",
  "/dpr": "Today’s DPR",
  "/more": "More",
  "/more/boq-import": "BOQ Import",
};

/**
 * Single responsive shell:
 * - Below 1024 px: exact 430 px mobile layout + floating 5-tab BottomBar (unchanged).
 * - 1024 px and above: Constier-inspired left sidebar + top bar + spacious card grid.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, projects: dbProjects, activeProjectId: dbProjectId, setActiveProjectId: setDbProjectId } =
    useProject();
  const [fallbackProjectId, setFallbackProjectId] = useState(portfolioProjects[0].id);
  const [search, setSearch] = useState("");

  const usingRealProjects = Boolean(user && dbProjects.length > 0);
  const activeProjectId = usingRealProjects ? (dbProjectId ?? dbProjects[0].id) : fallbackProjectId;
  const displayName = user?.name ?? project.user.name;
  const displayInitials = user
    ? user.name
        .split(" ")
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : project.user.initials;
  const displayRole = user ? user.role.toUpperCase() : "Demo mode";

  const title =
    PAGE_TITLES[pathname] ??
    (pathname.startsWith("/project-data/") ? "Document Viewer" : "SiteTrack");

  const isMatch = (patterns: string[]) =>
    patterns.some((p) => (p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)));

  function renderNavGroup(
    heading: string,
    items: { href: string; match: string[]; label: string; Icon: typeof Folder; badge?: string }[],
  ) {
    return (
      <div className="mb-6">
        <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-muted">
          {heading}
        </p>
        <ul className="space-y-1">
          {items.map(({ href, match, label, Icon, badge }) => {
            const active = isMatch(match);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-12 items-center gap-3 rounded-2xl px-3.5 text-[14px] font-bold transition-colors ${
                    active
                      ? "bg-orange-grad text-ink shadow-[0_6px_16px_rgba(238,138,34,0.28)]"
                      : "text-muted hover:bg-cream hover:text-ink"
                  }`}
                >
                  <Icon size={19} strokeWidth={2} aria-hidden="true" />
                  <span className="flex-1">{label}</span>
                  {badge && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        active ? "bg-white/80 text-ink" : "bg-grey-soft text-muted"
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <div className="relative mx-auto min-h-dvh w-full max-w-[430px] lg:flex lg:max-w-none">
      {/* Desktop Left Sidebar (>= 1024 px only) */}
      <aside
        aria-label="Desktop navigation"
        className="sticky top-0 hidden h-dvh w-[256px] shrink-0 flex-col border-r border-grey/60 bg-white/90 px-4 py-6 backdrop-blur lg:flex"
      >
        <Link href="/dashboard" className="mb-7 block px-1">
          <Logo />
        </Link>

        <nav className="flex-1 overflow-y-auto pr-1">
          {renderNavGroup("Main Menu", MAIN_NAV)}
          {renderNavGroup("Management", MGMT_NAV)}
          {renderNavGroup("Others", OTHER_NAV)}
        </nav>

        <Link
          href={user ? "/settings" : "/login"}
          className="mt-4 flex items-center gap-3 rounded-2xl bg-cream p-3 transition-colors hover:bg-sand/50"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-[14px] font-extrabold text-white">
            {displayInitials}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13px] font-extrabold text-ink">{displayName}</p>
            <p className="truncate text-[12px] text-muted">{user ? displayRole : "Sign in →"}</p>
          </div>
        </Link>
      </aside>

      {/* Right pane (full width on desktop; 430 px mobile column on phone) */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop Top Bar (>= 1024 px only) */}
        <header className="sticky top-0 z-30 hidden h-[78px] items-center justify-between gap-4 border-b border-grey/50 bg-cream/85 px-7 backdrop-blur lg:flex">
          <div className="flex min-w-0 items-center gap-4">
            <h1 className="whitespace-nowrap text-[20px] font-extrabold text-ink">{title}</h1>
            <label className="hidden xl:block">
              <span className="sr-only">Switch project</span>
              <select
                value={activeProjectId}
                onChange={(e) =>
                  usingRealProjects ? setDbProjectId(e.target.value) : setFallbackProjectId(e.target.value)
                }
                className="min-h-11 max-w-[240px] truncate rounded-full bg-white px-4 text-[13px] font-bold text-ink shadow-[0_4px_14px_rgba(214,128,60,0.1)]"
              >
                {usingRealProjects
                  ? dbProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))
                  : portfolioProjects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-3">
            <label className="relative w-[220px]">
              <span className="sr-only">Search SiteTrack</span>
              <Search
                size={16}
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search..."
                className="min-h-11 w-full rounded-full bg-white pl-10 pr-4 text-[14px] text-ink shadow-[0_4px_14px_rgba(214,128,60,0.1)] placeholder:text-muted"
              />
            </label>

            <Link
              href="/reports"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-grad px-5 text-[14px] font-bold text-ink shadow-[0_6px_16px_rgba(238,138,34,0.3)]"
            >
              <Download size={16} aria-hidden="true" />
              Export
            </Link>

            <button
              type="button"
              aria-label="Notifications"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink shadow-[0_4px_14px_rgba(214,128,60,0.12)]"
            >
              <Bell size={19} aria-hidden="true" />
            </button>

            <Link
              href={user ? "/more" : "/login"}
              aria-label={user ? displayName : "Sign in"}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-[14px] font-extrabold text-white"
            >
              {displayInitials}
            </Link>
          </div>
        </header>

        <main className="px-5 pb-36 pt-6 lg:mx-auto lg:w-full lg:max-w-[1400px] lg:flex-1 lg:p-7">
          <OfflineBanner />
          {children}
        </main>
      </div>

      {/* Mobile floating pill bar (< 1024 px only) */}
      <BottomBar />
    </div>
  );
}
