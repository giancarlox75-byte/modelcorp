"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { statusLabel, type Status as S } from "@/config/platform";
import { track } from "@/lib/analytics";

export function Cta({ href, children, kind = "solid", name, location, onClick }: { href: string; children: ReactNode; kind?: "solid" | "line"; name: string; location: string; onClick?: () => void }) {
  return (
    <Link
      href={href}
      className={`btn btn-${kind}`}
      onClick={() => {
        track("cta_click", { cta: name, location });
        onClick?.();
      }}
    >
      {children}
    </Link>
  );
}

/** Solid = available, hatched = in development, outlined = planned, dashed = vision. */
export function Status({ s, className = "" }: { s: S; className?: string }) {
  return (
    <span className={`status ${className}`}>
      <i className={`mark mark-${s}`} aria-hidden />
      {statusLabel[s]}
    </span>
  );
}

/** Calls `onSeen` once, when the element is properly on screen. */
export function Seen({ onSeen, children, className }: { onSeen: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onSeen);
  cb.current = onSeen;
  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        cb.current();
      },
      { rootMargin: "-30% 0px -30% 0px" },
    );
    io.observe(ref.current!);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
