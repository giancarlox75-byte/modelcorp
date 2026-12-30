"use client";

import { Wordmark } from "@/components/Wordmark";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, Tile, type IconName } from "./Icon";

/** Shows that a page is on its way. A loading.tsx here makes Next 15 drop some form updates, so don't add one. */
function Label({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opening" : undefined}>{children}</span>;
}

export type SideLink = [label: string, href: string, icon: IconName];

/** The bar on the left, the same before and after signing in. On a phone it opens from "Menu". */
export function SideFrame({ home, start, links, chats, children }: { home: string; start: (close: () => void) => ReactNode; links: SideLink[]; chats: ReactNode; children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  return (
    <header className="side" data-open={open || undefined}>
      <div className="side-top">
        <Link href={home} className="wordmark" aria-label="ModelCorp home">
          <Wordmark />
        </Link>
        <button type="button" className="textbtn side-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <div className="side-body">
        <div className="side-start">{start(() => setOpen(false))}</div>
        <nav aria-label="Workspace">
          {links.map(([label, href, icon]) => (
            <Link key={label} href={href} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
              <Tile name={icon} />
              <Label>{label}</Label>
            </Link>
          ))}
        </nav>
        <nav aria-label="Chats" className="side-chats">
          <h2>Chats</h2>
          {chats}
        </nav>
        {children}
      </div>
    </header>
  );
}

const links: SideLink[] = [
  ["Today", "/app/today", "today"],
  ["Check-up", "/app/checkup", "checkup"],
  ["Customers", "/app/customers", "customers"],
  ["Assistant", "/app/assistant", "assistant"],
  ["Bookings", "/app/bookings", "bookings"],
  ["Money", "/app/money", "money"],
  ["Projects", "/app/projects", "projects"],
  ["Documents", "/app/documents", "documents"],
  ["Connections", "/app/connections", "connections"],
  ["Activity", "/app/activity", "activity"],
  ["Settings", "/app/settings", "settings"],
];

export function Side({ chats, admin, credits, plan, sells }: { chats: { id: string; title: string }[]; admin: boolean; credits: { used: number; limit: number }; plan: string; sells: boolean }) {
  const path = usePathname();
  // People who sell things get their products. For everyone else it would only be in the way.
  const mine: SideLink[] = sells ? links.flatMap((l): SideLink[] => (l[2] === "money" ? [["Products", "/app/products", "products"], l] : [l])) : links;
  return (
    <SideFrame
      home="/app"
      start={() => (
        <Link href="/app" className="side-new">
          <Icon name="chat" />
          New chat
        </Link>
      )}
      links={admin ? [...mine, ["Admin", "/app/admin", "admin"]] : mine}
      chats={
        <>
          {chats.length === 0 && <p>Your chats will be listed here.</p>}
          {chats.map((c) => (
            <Link key={c.id} href={`/app/c/${c.id}`} aria-current={path === `/app/c/${c.id}` ? "page" : undefined}>
              <Label>{c.title}</Label>
            </Link>
          ))}
          {chats.length >= 40 && (
            <Link href="/app/chats" aria-current={path === "/app/chats" ? "page" : undefined}>
              <Label>All chats</Label>
            </Link>
          )}
        </>
      }
    >
      <Link href="/app/settings#plan" className="side-credits">
        <span>{plan} plan</span>
        <span className="meter" aria-hidden>
          <i style={{ width: `${(credits.used / credits.limit) * 100}%` }} />
        </span>
        <span>
          {(credits.limit - credits.used).toLocaleString("en-US")} of {credits.limit.toLocaleString("en-US")} credits left
        </span>
      </Link>
    </SideFrame>
  );
}
