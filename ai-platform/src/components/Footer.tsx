"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { footerNav } from "@/config/nav";
import { site } from "@/config/site";

/** The home page fits one screen, so its footer is one line. */
const short = [["Pricing", "/pricing"], ["How it works", "/platform"], ["Help", "/help"], ["Security", "/security"], ["Privacy", "/privacy"], ["Terms", "/terms"]];

export function Footer() {
  if (usePathname() === "/")
    return (
      <footer className="footer-short">
        <nav className="wrap" aria-label="Footer">
          <span>© {new Date().getFullYear()} ModelCorp</span>
          {short.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
      </footer>
    );
  return (
    <footer className="footer">
      <div className="wrap footer-cols">
        <p className="footer-line">
          Say it. Approve it.
          <br />
          Done.
        </p>
        {footerNav.map((g) => (
          <nav key={g.title} aria-label={g.title}>
            <h2>{g.title}</h2>
            <ul>
              {g.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="wrap footer-end">
        <p>© {new Date().getFullYear()} ModelCorp</p>
        {site.social.length > 0 && (
          <ul>
            {site.social.map((s) => (
              <li key={s.label}>
                <a href={s.href} rel="noopener">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="footer-mark" aria-hidden>
        modelcorp
      </div>
    </footer>
  );
}
