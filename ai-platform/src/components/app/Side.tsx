"use client";

import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** Shows that a page is on its way. A loading.tsx here makes Next 15 drop some form updates, so don't add one. */
function Label({ children }: { children: string }) {
  const { pending } = useLinkStatus();
  return <span className={pending ? "opening" : undefined}>{children}</span>;
}

export function Side({ chats, admin, credits, plan }: { chats: { id: string; title: string }[]; admin: boolean; credits: { used: number; limit: number }; plan: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const on = (href: string) => (path === href || path.startsWith(href + "/") ? "page" : undefined);
  return (
    <header className="side" data-open={open || undefined}>
      <div className="side-top">
        <Link href="/app" className="wordmark">
          modelcorp
        </Link>
        <button type="button" className="textbtn side-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <div className="side-body">
        <Link href="/app" className="btn btn-solid btn-sm">
          New chat
        </Link>
        <nav aria-label="Workspace">
          {[
            ["Today", "/app/today"],
            ["Customers", "/app/customers"],
            ["Bookings", "/app/bookings"],
            ["Money", "/app/money"],
            ["Projects", "/app/projects"],
            ["Documents", "/app/documents"],
            ["Connections", "/app/connections"],
            ["Activity", "/app/activity"],
            ["Settings", "/app/settings"],
            ...(admin ? [["Admin", "/app/admin"]] : []),
          ].map(([l, h]) => (
            <Link key={h} href={h} aria-current={on(h)}>
              <Label>{l}</Label>
            </Link>
          ))}
        </nav>
        <nav aria-label="Chats" className="side-chats">
          <h2>Chats</h2>
          {chats.length === 0 && <p>Your chats will be listed here.</p>}
          {chats.map((c) => (
            <Link key={c.id} href={`/app/c/${c.id}`} aria-current={on(`/app/c/${c.id}`)}>
              <Label>{c.title}</Label>
            </Link>
          ))}
          {chats.length >= 40 && (
            <Link href="/app/chats" aria-current={on("/app/chats")}>
              <Label>All chats</Label>
            </Link>
          )}
        </nav>
        <Link href="/app/settings#plan" className="side-credits">
          <span>{plan} plan</span>
          <span className="meter" aria-hidden>
            <i style={{ width: `${(credits.used / credits.limit) * 100}%` }} />
          </span>
          <span>
            {(credits.limit - credits.used).toLocaleString("en-US")} of {credits.limit.toLocaleString("en-US")} credits left
          </span>
        </Link>
      </div>
    </header>
  );
}
