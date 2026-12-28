"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { annualSaving, limitRows, perMonth, plans, PRICING_NOTE, usd, type Billing } from "@/config/plans";
import { track } from "@/lib/analytics";
import { Seen } from "./ui";

export function Pricing({ children }: { children?: React.ReactNode }) {
  const path = usePathname();
  const [billing, setBilling] = useState<Billing>("monthly");
  const best = Math.max(...plans.map((p) => (p.price.monthly ? Math.round((annualSaving(p) / (p.price.monthly * 12)) * 100) : 0)));

  return (
    <Seen onSeen={() => track("pricing_view", { path })}>
      <div className="billing" role="radiogroup" aria-label="Billing period">
        {(["monthly", "annual"] as const).map((b) => (
          <label key={b}>
            <input
              type="radio"
              name="billing"
              checked={billing === b}
              onChange={() => {
                setBilling(b);
                track("billing_select", { billing: b });
              }}
            />
            <span>{b === "monthly" ? "Monthly" : `Annual, save ${best}%`}</span>
          </label>
        ))}
      </div>

      <div className="plans">
        {plans.map((p) => (
          <section key={p.id} className="plan" data-featured={p.featured || undefined} aria-label={p.name}>
            <div className="plan-name">
              <h3>{p.name}</h3>
              {p.badge && <span>{p.badge}</span>}
            </div>
            <p className="plan-for">{p.audience}</p>
            <p className="plan-price">
              <b>{usd(perMonth(p, billing))}</b> {p.price.monthly ? "a month" : "forever"}
            </p>
            <p className="plan-bill">
              {!p.price.monthly ? "No card needed" : billing === "annual" ? `${usd(p.price.annual)} billed once a year. You save ${usd(annualSaving(p))}.` : "Billed monthly. Cancel any time."}
            </p>
            <Link
              href={p.price.monthly ? `/signup?plan=${p.id}&billing=${billing}` : "/signup"}
              className={`btn ${p.featured ? "btn-solid" : "btn-line"}`}
              onClick={() => track("plan_select", { plan: p.id, billing })}
            >
              {p.cta}
            </Link>
            <dl>
              {limitRows.map((r) => (
                <div key={r.label}>
                  <dt>{r.label}</dt>
                  <dd>{r.value(p)}</dd>
                </div>
              ))}
            </dl>
            <ul>
              {p.includes.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="plan-terms">
        <p>
          <b>What&rsquo;s a credit?</b> {limitRows[0].hint}
        </p>
        <p>
          <b>At your limit?</b> New work waits until your credits renew or you upgrade. No automatic charges.
        </p>
        <p>
          <b>Leaving?</b> Cancel in Settings, by yourself, and keep your plan until the period you paid for ends.
        </p>
      </div>
      <p className="plan-note">{PRICING_NOTE}</p>
      {children}
    </Seen>
  );
}
