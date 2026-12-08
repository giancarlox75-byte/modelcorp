"use client";

import { useEffect } from "react";

/**
 * Remembers where a visitor came from (ad click ids, UTM tags, first page,
 * referring site) so a booking can be tied back to the ad that produced it.
 * First touch is kept; a new paid click (gclid/fbclid/utm) replaces it.
 * Stored only in this browser until the visitor submits the booking form.
 */
export const ATTR_KEY = "mc_attr";
export const ATTR_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;
export type Attr = Partial<Record<(typeof ATTR_FIELDS)[number] | "landing_path" | "referrer", string>> & { ts?: number };

const MAX_AGE = 90 * 864e5;

export function readAttr(): Attr {
  try {
    const a = JSON.parse(localStorage.getItem(ATTR_KEY) ?? "null") as Attr | null;
    if (!a || (a.ts && Date.now() - a.ts > MAX_AGE)) return {};
    return a;
  } catch {
    return {};
  }
}

export function Attribution() {
  useEffect(() => {
    try {
      const q = new URLSearchParams(location.search);
      const fresh: Attr = {};
      for (const k of ATTR_FIELDS) {
        const v = q.get(k);
        if (v) fresh[k] = v.slice(0, 300);
      }
      const paid = Object.keys(fresh).length > 0;
      const prev = readAttr();
      if (!paid && prev.ts) return;
      let referrer = "";
      try {
        if (document.referrer && new URL(document.referrer).host !== location.host) referrer = document.referrer.slice(0, 500);
      } catch {}
      const next: Attr = { ...fresh, landing_path: (location.pathname + location.search).slice(0, 300), ts: Date.now() };
      if (referrer) next.referrer = referrer;
      localStorage.setItem(ATTR_KEY, JSON.stringify(next));
    } catch {
      // Storage blocked: attribution is optional.
    }
  }, []);
  return null;
}
