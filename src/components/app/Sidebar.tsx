"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Wordmark } from "@/components/ui/Wordmark";

export interface NavItem {
  href: string;
  l: string;
  icon: ReactNode;
  /** Shown but not clickable: a section that ships in a later release. */
  soon?: boolean;
}

const I = (d: string) => (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

export const ICONS = {
  overview: I("M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z"),
  projects: I("M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"),
  plus: I("M12 5v14M5 12h14"),
  studio: I("M12 3 3 8l9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"),
  estimate: I("M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21zM10 8h4M10 12h4M10 16h2"),
  pros: I("M16 20v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-1a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"),
  messages: I("M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12"),
  leads: I("M3 5h18l-7 8v6l-4 2v-8z"),
  catalog: I("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"),
  bell: I("M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"),
  hardhat: I("M2 18h20M4 18v-3a8 8 0 0 1 16 0v3M10 7V4h4v3M12 4v4"),
  calendar: I("M4 6h16v15H4zM4 10h16M9 3v4M15 3v4"),
  docs: I("M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6"),
  chart: I("M4 20V10M10 20V4M16 20v-7M22 20H2"),
  settings: I("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1"),
};

export function navFor(role: string): { main: NavItem[]; later: NavItem[] } {
  const staff = ["owner", "admin", "consultant"].includes(role);
  const contractor = role === "contractor";
  const main: NavItem[] = [
    { href: "/app", l: "Overview", icon: ICONS.overview },
  ];
  if (contractor) main.push({ href: "/app/jobs", l: "My jobs", icon: ICONS.hardhat }, { href: "/app/calendar", l: "Schedule", icon: ICONS.calendar }, { href: "/app/bids", l: "Bid requests", icon: ICONS.estimate }, { href: "/app/profile", l: "Company profile", icon: ICONS.pros });
  else main.push({ href: "/app/projects", l: "Projects", icon: ICONS.projects });
  if (!contractor) main.push({ href: "/app/projects/new", l: staff ? "New project" : "Start a project", icon: ICONS.plus });
  if (staff) main.push({ href: "/app/leads", l: "Leads", icon: ICONS.leads }, { href: "/app/proposals", l: "Proposals", icon: ICONS.estimate }, { href: "/app/calendar", l: "Calendar", icon: ICONS.calendar }, { href: "/app/consult", l: "Consultations", icon: ICONS.studio }, { href: "/app/contractors", l: "Contractors", icon: ICONS.pros }, { href: "/app/bids", l: "Bids", icon: ICONS.estimate }, { href: "/app/documents", l: "Documents", icon: ICONS.docs }, { href: "/app/catalog", l: "Catalog", icon: ICONS.catalog });
  if (role === "owner" || role === "admin") main.push({ href: "/app/reports", l: "Reports", icon: ICONS.chart });
  if (!staff && !contractor) main.push({ href: "/app/proposals", l: "Proposals", icon: ICONS.estimate }, { href: "/app/home", l: "My home", icon: ICONS.docs }, { href: "/app/request", l: "Request a service", icon: ICONS.leads });
  if (staff) main.push({ href: "/app/assessments", l: "Assessments", icon: ICONS.chart });
  main.push({ href: "/app/messages", l: "Messages", icon: ICONS.messages });
  main.push({ href: "/app/notifications", l: "Notifications", icon: ICONS.bell });
  main.push({ href: "/app/settings", l: "Settings", icon: ICONS.settings });
  const later: NavItem[] = staff
    ? []
    : contractor
      ? []
      : [];
  return { main, later };
}

export function Sidebar({ name, roleLabel, role, footer, unread = 0, alerts = 0 }: { name: string; roleLabel: string; role: string; footer?: ReactNode; unread?: number; alerts?: number }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const { main, later } = navFor(role);
  const isActive = (href: string) => (href === "/app" ? path === "/app" : href === "/app/projects" ? path === "/app/projects" || (path.startsWith("/app/projects/") && path !== "/app/projects/new") : path.startsWith(href));
  const initials = name
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  const list = (
    <>
      <nav className="flex flex-col gap-0.5 text-[14px]">
        {main.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${isActive(n.href) ? "bg-white/[0.07] text-white" : "text-white/55 hover:bg-white/[0.04] hover:text-white"}`}
          >
            <span className={isActive(n.href) ? "text-white" : "text-white/40"}>{n.icon}</span>
            {n.l}
            {n.href === "/app/messages" && unread > 0 && <span className="ml-auto rounded-full bg-white px-1.5 py-px font-mono text-[10px] font-medium text-black">{unread > 99 ? "99+" : unread}</span>}
            {n.href === "/app/notifications" && alerts > 0 && <span className="ml-auto rounded-full bg-white px-1.5 py-px font-mono text-[10px] font-medium text-black">{alerts > 99 ? "99+" : alerts}</span>}
          </Link>
        ))}
      </nav>
      {later.length > 0 && <p className="eyebrow mb-2 mt-9 px-3">Coming next</p>}
      <div className="flex flex-col gap-0.5 text-[14px]">
        {later.map((n) => (
          <div key={n.l} aria-disabled className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2.5 text-white/25">
            <span>{n.icon}</span>
            {n.l}
            <span className="ml-auto font-mono text-[9px] uppercase tracking-[0.12em] text-white/25">Soon</span>
          </div>
        ))}
      </div>
    </>
  );

  return (
    <>
      {/* desktop */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line px-5 py-8 lg:flex">
        <Wordmark href="/app" className="px-3 text-[22px]" />
        <div className="mt-12 flex-1 overflow-y-auto">{list}</div>
        <div className="mt-6 border-t border-line px-1 pt-5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 font-mono text-[11px]">{initials || "·"}</span>
            <div className="min-w-0">
              <p className="truncate text-[13.5px]">{name}</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">{roleLabel}</p>
            </div>
          </div>
          {footer && <div className="mt-4">{footer}</div>}
        </div>
      </aside>

      {/* mobile */}
      <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-ink/85 px-5 py-4 backdrop-blur lg:hidden">
        <Wordmark href="/app" className="text-[21px]" />
        <a href="/app/notifications" aria-label="Notifications" className="relative ml-auto mr-3 grid h-9 w-9 place-items-center text-white/70">
          {ICONS.bell}
          {alerts > 0 && <span className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-white" />}
        </a>
        <button onClick={() => setOpen((o) => !o)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} className="grid h-9 w-9 place-items-center">
          <span className="relative block h-3 w-6">
            <span className={`absolute left-0 h-px w-6 bg-white transition-all duration-300 ${open ? "top-1.5 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-px w-6 bg-white transition-all duration-300 ${open ? "top-1.5 -rotate-45" : "top-3"}`} />
          </span>
        </button>
      </header>
      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[65px] z-30 overflow-y-auto bg-ink px-4 py-6 lg:hidden">
          {list}
          <div className="mt-8 border-t border-line px-3 pt-5">
            <p className="text-[14px]">{name}</p>
            <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">{roleLabel}</p>
            {footer && <div className="mt-4">{footer}</div>}
          </div>
        </div>
      )}
    </>
  );
}
