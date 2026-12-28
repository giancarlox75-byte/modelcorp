"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { site } from "@/config/site";
import { track } from "@/lib/analytics";

const KEY = "mc-consent";

/** Page views, plus Google Tag Manager only if configured and only after the visitor agrees. */
export function Analytics() {
  const path = usePathname();
  const gtm = /^GTM-[A-Z0-9]+$/.test(site.gtmId) ? site.gtmId : null;
  const [consent, setConsent] = useState<"yes" | "no" | "ask" | null>(null);

  useEffect(() => track("page_view", { path }), [path]);

  useEffect(() => {
    if (!gtm) return;
    const refused = (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {}
    setConsent(saved === "yes" || saved === "no" ? saved : refused ? "no" : "ask");
  }, [gtm]);

  const choose = (v: "yes" | "no") => {
    try {
      localStorage.setItem(KEY, v);
    } catch {}
    setConsent(v);
  };

  if (!gtm) return null;
  return (
    <>
      {consent === "yes" && <Script id="gtm" src={`https://www.googletagmanager.com/gtm.js?id=${gtm}`} onLoad={() => window.dataLayer?.push({ "gtm.start": Date.now(), event: "gtm.js" })} />}
      {consent === "ask" && (
        <div className="consent" role="region" aria-label="Cookie choice">
          <p>
            May we use analytics cookies to see which parts of this site help? <a href="/cookies">Details</a>
          </p>
          <button type="button" className="btn btn-line btn-sm" onClick={() => choose("no")}>
            No thanks
          </button>
          <button type="button" className="btn btn-line btn-sm" onClick={() => choose("yes")}>
            Allow
          </button>
        </div>
      )}
    </>
  );
}
