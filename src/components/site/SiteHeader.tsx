"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Wordmark } from "@/components/ui/Wordmark";
import { site, telHref } from "@/lib/site";

const SERVICES = [
  { href: "/remodeling/kitchens", l: "Kitchens", d: "Layouts, cabinetry, counters and lighting" },
  { href: "/remodeling/bathrooms", l: "Bathrooms", d: "Primary suites, hall baths and powder rooms" },
  { href: "/remodeling/basements", l: "Basements", d: "Finished lower levels, suites and bars" },
  { href: "/remodeling/living-spaces", l: "Living spaces & bedrooms", d: "Family rooms, bedrooms, offices and laundry" },
];

const MODERN = [
  { href: "/smartliving", l: "ModelCorp SmartLiving", d: "Control panels, lighting, security, climate and water protection" },
  { href: "/energy", l: "Energy & efficiency", d: "Monitoring, smart panels, HVAC and efficiency upgrades" },
  { href: "/assessment", l: "Home Intelligence Assessment", d: "A whole-home review with prioritized recommendations" },
];

const LINKS = [
  { href: "/how-it-works", l: "How it works" },
  { href: "/about", l: "About" },
  { href: "/financing", l: "Financing" },
  { href: "/faq", l: "FAQ" },
];

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    setOpen(false);
    setMenu(false);
  }, [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && (setMenu(false), setOpen(false));
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, []);

  const enter = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setMenu(true);
  };
  const leave = () => {
    closeTimer.current = setTimeout(() => setMenu(false), 120);
  };
  const servicesActive = path.startsWith("/remodeling") || ["/smartliving", "/energy", "/assessment"].includes(path);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${scrolled || open || menu ? "border-b border-line bg-ink/90 backdrop-blur-xl" : "border-b border-line bg-ink"}`}>
      <div className="mx-auto flex h-[72px] max-w-[1320px] items-center justify-between gap-6 px-6 md:px-10">
        <Wordmark className="text-[24px]" />

        <nav className="hidden items-center gap-1 text-[14px] lg:flex" aria-label="Main">
          <div className="relative" onMouseEnter={enter} onMouseLeave={leave}>
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              aria-expanded={menu}
              aria-haspopup="true"
              className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 transition-colors hover:text-white ${servicesActive || menu ? "text-white" : "text-white/85"}`}
            >
              Services
              <svg width="10" height="10" viewBox="0 0 10 10" className={`transition-transform ${menu ? "rotate-180" : ""}`} aria-hidden>
                <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.3" />
              </svg>
            </button>
            {menu && (
              <div className="absolute left-1/2 top-full w-[760px] -translate-x-1/2 pt-3">
                <div className="grid grid-cols-3 gap-1 border border-line-strong bg-ink-2 p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
                  <p className="col-span-2 px-3.5 pt-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/55">Remodeling &amp; renovation</p>
                  <p className="px-3.5 pt-2 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/55">Smarter homes</p>
                  <div className="col-span-2 grid grid-cols-2 gap-1">
                  {SERVICES.map((s) => (
                    <Link key={s.href} href={s.href} className="p-3.5 transition-colors hover:bg-white/[0.06]">
                      <p className="text-[14.5px] text-white">{s.l}</p>
                      <p className="mt-1 text-[12.5px] leading-snug text-white/70">{s.d}</p>
                    </Link>
                  ))}
                  </div>
                  <div className="grid gap-1 border-l border-line pl-1">
                    {MODERN.map((s) => (
                      <Link key={s.href} href={s.href} className="p-3.5 transition-colors hover:bg-white/[0.06]">
                        <p className="text-[14.5px] text-white">{s.l}</p>
                        <p className="mt-1 text-[12.5px] leading-snug text-white/70">{s.d}</p>
                      </Link>
                    ))}
                  </div>
                  <Link href="/how-it-works" className="col-span-3 mt-1 flex items-center justify-between border-t border-line px-3.5 py-3 text-[13px] text-white/80 hover:text-white">
                    See how a project works, start to finish <span>→</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`rounded-full px-3.5 py-2 transition-colors hover:text-white ${path === l.href ? "text-white" : "text-white/85"}`}>
              {l.l}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {site.phone && (
            <a href={telHref(site.phone)} className="hidden px-3 text-[14px] tabular-nums text-white/85 transition-colors hover:text-white xl:block">
              {site.phone}
            </a>
          )}
          <Link href="/login" className="hidden rounded-full px-3.5 py-2 text-[14px] text-white/85 transition-colors hover:text-white md:block">
            Client sign in
          </Link>
          <Link href="/book" className="hidden h-10 items-center bg-white px-5 text-[14px] font-medium text-black transition-colors hover:bg-white/85 sm:inline-flex">
            Book a consultation
          </Link>
          <button className="ml-2 grid h-10 w-10 place-items-center lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            <span className="relative block h-3 w-6">
              <span className="absolute left-0 top-0 block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(6px) rotate(45deg)" : "" }} />
              <span className="absolute bottom-0 left-0 block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(-5px) rotate(-45deg)" : "" }} />
            </span>
          </button>
        </div>
      </div>

      {open && (
        <div className="max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-line bg-ink px-6 pb-8 pt-4 lg:hidden">
          <p className="eyebrow mb-2 mt-2">Services</p>
          {SERVICES.map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-line py-3.5 text-[20px] tracking-tight">
              {l.l}
            </Link>
          ))}
          <p className="eyebrow mb-2 mt-8">Smarter homes</p>
          {MODERN.map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-line py-3.5 text-[20px] tracking-tight">
              {l.l}
            </Link>
          ))}
          <p className="eyebrow mb-2 mt-8">Company</p>
          {[...LINKS, { href: "/contractors", l: "For contractors" }, { href: "/login", l: "Client sign in" }].map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-line py-3.5 text-[20px] tracking-tight">
              {l.l}
            </Link>
          ))}
          <div className="mt-8 grid gap-3">
            <Link href="/book" className="flex h-13 items-center justify-center bg-white text-[16px] font-medium text-black">
              Book a free consultation
            </Link>
            {site.phone && (
              <a href={telHref(site.phone)} className="flex h-13 items-center justify-center border border-line-strong text-[16px]">
                Call {site.phone}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
