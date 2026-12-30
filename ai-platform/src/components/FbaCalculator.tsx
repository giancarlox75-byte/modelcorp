"use client";

import { useState } from "react";
import { cash } from "@/config/money";
import { earns } from "@/config/products";

const fields = [
  ["price_cents", "Selling price", "24.99"],
  ["cost_cents", "Product cost", "4.50"],
  ["ship_cents", "Shipping to Amazon", "1.20"],
  ["fees_cents", "Amazon fees", "8.10"],
  ["ads_cents", "Ads per sale", "3.00"],
] as const;

/** The same sums as the Products page, for anyone. It starts with an example, and nothing typed leaves the page. */
export function FbaCalculator() {
  const [v, set] = useState<Record<string, string>>(Object.fromEntries(fields.map(([k, , x]) => [k, x])));
  const cents = (k: string) => (/^\d{1,7}(\.\d{1,2})?$/.test(v[k].trim()) ? Math.round(Number(v[k]) * 100) : null);
  const e = earns(Object.fromEntries(fields.map(([k]) => [k, cents(k)])) as Parameters<typeof earns>[0]);
  const percent = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);
  return (
    <div className="calc">
      <div className="pair">
        {fields.map(([k, label]) => (
          <div className="field" key={k}>
            <label htmlFor={k}>{label}, $</label>
            <input id={k} inputMode="decimal" maxLength={10} value={v[k]} onChange={(ev) => set({ ...v, [k]: ev.target.value })} />
          </div>
        ))}
      </div>
      <dl aria-live="polite">
        {[
          ["Left from one sale", e.profit === null ? "–" : cash(e.profit, "USD")],
          ["Share of the price", percent(e.margin)],
          ["Return on stock", percent(e.back)],
        ].map(([t, x]) => (
          <div key={t}>
            <dt>{t}</dt>
            <dd>{x}</dd>
          </div>
        ))}
      </dl>
      <p className="empty">Example numbers: put in your own. Find your fees with the revenue calculator in Amazon Seller Central. Tax, returns and long storage aren&rsquo;t included.</p>
    </div>
  );
}
