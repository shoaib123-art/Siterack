"use client";

import { BarChart3, ClipboardList, Folder, Home, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/project-data", label: "Project Data", Icon: Folder },
  { href: "/progress", label: "Progress", Icon: BarChart3 },
  { href: "/dpr", label: "Daily report", Icon: ClipboardList },
  { href: "/more", label: "More", Icon: MoreHorizontal },
];

/** Floating pill with 5 tabs; the active tab has an orange gradient circle. */
export default function BottomBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed bottom-6 left-1/2 z-40 w-[calc(100%-40px)] max-w-[390px] -translate-x-1/2 rounded-full bg-white px-2 py-2 shadow-[0_12px_30px_rgba(214,128,60,0.2)] lg:hidden"
    >
      <ul className="flex items-center justify-between">
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex h-12 w-12 items-center justify-center rounded-full ${
                  active ? "bg-orange-grad h-[48px] w-[48px]" : ""
                }`}
              >
                <Icon size={24} strokeWidth={1.9} aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
