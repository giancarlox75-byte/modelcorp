"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/ui/Wordmark";

const LINKS = [
  { href: "#platform", l: "Platform" },
  { href: "#studio", l: "Studio" },
  { href: "#estimates", l: "Estimates" },
  { href: "#professionals", l: "Professionals" },
];

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  return (
    <header className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${scrolled ? "border-b border-line bg-ink/75 backdrop-blur-xl" : "border-b border-transparent"}`}>
      <div className="mx-auto flex h-20 max-w-[1520px] items-center justify-between px-6 md:px-12">
        <Wordmark className="text-[26px]" />
        <nav className="hidden items-center gap-10 text-[14px] text-white/65 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="transition-colors hover:text-white">
              {l.l}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-6 md:flex">
          <Link href="/login" className="text-[14px] text-white/65 transition-colors hover:text-white">
            Sign in
          </Link>
          <Link href="/signup" className="inline-flex h-10 items-center rounded-full bg-white px-5 text-[14px] font-medium text-black transition-transform hover:scale-[1.03]">
            Start a project
          </Link>
        </div>
        <button className="md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          <span className="block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(3px) rotate(45deg)" : "" }} />
          <span className="mt-1.5 block h-px w-6 bg-white transition-transform" style={{ transform: open ? "translateY(-4px) rotate(-45deg)" : "" }} />
        </button>
      </div>
      {open && (
        <div className="border-t border-line bg-ink px-6 pb-8 pt-4 md:hidden">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="block border-b border-line py-4 text-2xl tracking-tight">
              {l.l}
            </a>
          ))}
          <div className="mt-8 flex gap-3">
            <Link href="/login" className="flex h-12 flex-1 items-center justify-center rounded-full border border-line-strong">Sign in</Link>
            <Link href="/signup" className="flex h-12 flex-1 items-center justify-center rounded-full bg-white font-medium text-black">Start</Link>
          </div>
        </div>
      )}
    </header>
  );
}
