"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/ui/Wordmark";
import { site, telHref } from "@/lib/site";

const LINKS = [
  { href: "/remodeling/kitchens", l: "Kitchens" },
  { href: "/remodeling/bathrooms", l: "Bathrooms" },
  { href: "/remodeling/basements", l: "Basements" },
  { href: "/remodeling/living-spaces", l: "Living spaces" },
  { href: "/how-it-works", l: "How it works" },
  { href: "/financing", l: "Financing" },
];

export function SiteHeader() {
  const path = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled || open ? "border-b border-line bg-ink/85 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-20 max-w-[1520px] items-center justify-between gap-6 px-6 md:px-12">
        <Wordmark className="text-[26px]" />
        <nav className="hidden items-center gap-7 text-[14px] text-white/65 xl:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className={`transition-colors hover:text-white ${path === l.href ? "text-white" : ""}`}>
              {l.l}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-5">
          {site.phone && (
            <a href={telHref(site.phone)} className="hidden text-[14px] text-white/80 tabular-nums transition-colors hover:text-white md:block">
              {site.phone}
            </a>
          )}
          <Link href="/book" className="hidden h-10 items-center rounded-full bg-white px-5 text-[14px] font-medium text-black transition-transform hover:scale-[1.03] sm:inline-flex">
            Free consultation
          </Link>
          <button className="xl:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
            <span className="block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(3px) rotate(45deg)" : "" }} />
            <span className="mt-1.5 block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(-4px) rotate(-45deg)" : "" }} />
          </button>
        </div>
      </div>
      {open && (
        <div className="max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-line bg-ink px-6 pb-8 pt-2 xl:hidden">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="block border-b border-line py-4 text-2xl tracking-tight">
              {l.l}
            </Link>
          ))}
          <div className="mt-8 grid gap-3">
            <Link href="/book" className="flex h-13 items-center justify-center rounded-full bg-white text-[16px] font-medium text-black">
              Book a free consultation
            </Link>
            {site.phone && (
              <a href={telHref(site.phone)} className="flex h-13 items-center justify-center rounded-full border border-line-strong text-[16px]">
                Call {site.phone}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
