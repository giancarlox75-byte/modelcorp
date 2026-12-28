"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { mainNav, type NavItem } from "@/config/nav";
import { track } from "@/lib/analytics";
import { Status } from "./ui";

const Chevron = () => (
  <svg width="10" height="6" viewBox="0 0 10 6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
    <path d="m1 1 4 4 4-4" />
  </svg>
);

export function Header() {
  const path = usePathname();
  const [open, setOpen] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLElement>(null);
  const burger = useRef<HTMLButtonElement>(null);

  // The home page opens on white paper; the bar matches it until the page turns black.
  const [paper, setPaper] = useState(true);
  useEffect(() => {
    setOpen(null);
    setMenu(false);
    const hero = document.querySelector(".hero");
    if (!hero) return;
    const io = new IntersectionObserver(([e]) => setPaper(e.isIntersecting), { rootMargin: "-180px 0px 0px 0px" });
    io.observe(hero);
    return () => io.disconnect();
  }, [path]);

  useEffect(() => {
    const down = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(null);
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (open) root.current?.querySelector<HTMLButtonElement>(`[data-menu="${open}"]`)?.focus();
      else if (menu) burger.current?.focus();
      setOpen(null);
      setMenu(false);
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open, menu]);

  useEffect(() => {
    document.documentElement.style.overflow = menu ? "hidden" : "";
    const wide = matchMedia("(min-width: 1000px)");
    const close = () => wide.matches && setMenu(false);
    wide.addEventListener("change", close);
    return () => {
      document.documentElement.style.overflow = "";
      wide.removeEventListener("change", close);
    };
  }, [menu]);

  const close = () => {
    setOpen(null);
    setMenu(false);
  };

  return (
    <header className={`header${path === "/" && paper && !menu ? " white" : ""}`} ref={root} data-menu-open={menu || undefined}>
      <div className="header-row wrap">
        <Link href="/" className="wordmark" aria-label="ModelCorp home" onClick={close}>
          modelcorp
        </Link>

        <nav className="nav" aria-label="Main">
          {mainNav.map((item) =>
            item.children ? (
              <div
                className="nav-item"
                key={item.label}
                onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget && setOpen(null)}
              >
                <button type="button" data-menu={item.label} aria-expanded={open === item.label} aria-controls={`menu-${item.label}`} onClick={() => setOpen(open === item.label ? null : item.label)}>
                  {item.label} <Chevron />
                </button>
                {open === item.label && <Dropdown item={item} onPick={close} />}
              </div>
            ) : (
              <Link key={item.label} href={item.href} aria-current={path === item.href ? "page" : undefined}>
                {item.label}
              </Link>
            ),
          )}
        </nav>

        <div className="header-end">
          <Link href="/login" className="signin">
            Sign in
          </Link>
          <Link href="/signup" className="btn btn-solid btn-sm" onClick={() => track("cta_click", { cta: "get_started", location: "nav" })}>
            Get started
          </Link>
          <button ref={burger} type="button" className="burger" aria-expanded={menu} aria-controls="mobile-menu" aria-label={menu ? "Close menu" : "Open menu"} onClick={() => setMenu(!menu)}>
            <i />
            <i />
          </button>
        </div>
      </div>

      {menu && (
        <nav id="mobile-menu" className="mobile-menu" aria-label="Main">
          {mainNav.map((item) =>
            item.children ? (
              <details key={item.label} name="mobile-nav">
                <summary>
                  {item.label} <Chevron />
                </summary>
                <ul>
                  {[...item.children, ...(item.all ? [item.all] : [])].map((c) => (
                    <li key={c.href}>
                      <Link href={c.href} onClick={close}>
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <Link key={item.label} href={item.href} onClick={close}>
                {item.label}
              </Link>
            ),
          )}
          <div className="mobile-actions">
            <Link href="/signup" className="btn btn-solid" onClick={close}>
              Get started
            </Link>
            <Link href="/login" className="btn btn-line" onClick={close}>
              Sign in
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

function Dropdown({ item, onPick }: { item: NavItem; onPick: () => void }) {
  return (
    <div className="dropdown" id={`menu-${item.label}`} data-wide={item.children!.length > 5 || undefined}>
      <ul>
        {item.children!.map((c) => (
          <li key={c.href}>
            <Link href={c.href} onClick={onPick}>
              <b>{c.label}</b>
              <span>{c.note}</span>
              {c.status && <Status s={c.status} />}
            </Link>
          </li>
        ))}
      </ul>
      {item.all && (
        <Link href={item.all.href} className="dropdown-all" onClick={onPick}>
          {item.all.label}
        </Link>
      )}
    </div>
  );
}
