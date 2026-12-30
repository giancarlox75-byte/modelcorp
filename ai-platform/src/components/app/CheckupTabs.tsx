"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  ["Findings", "/app/checkup"],
  ["Results", "/app/checkup/results"],
  ["Competitors", "/app/checkup/competitors"],
] as const;

export function CheckupTabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="Check-up">
      {pages.map(([name, href]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
          {name}
        </Link>
      ))}
    </nav>
  );
}
