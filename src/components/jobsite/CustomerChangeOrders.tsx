"use client";

import { useState } from "react";
import { customerDecideChangeOrder } from "@/app/app/jobsite/actions";
import { money, shortDate } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, inputCls } from "./kit";

export interface CustomerCO {
  id: string;
  number: number;
  title: string;
  description: string;
  reason: string | null;
  schedule_days: number;
  photo_paths: string[];
  customer_price_cents: number | null;
  customer_status: string;
  customer_signer_name: string | null;
  customer_decided_at: string | null;
  reviewed_at: string | null;
}

export function CustomerChangeOrders({ projectId, orders, urls }: { projectId: string; orders: CustomerCO[]; urls: Record<string, string> }) {
  const [declining, setDeclining] = useState<string | null>(null);
  if (!orders.length) return <p className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-[14px] text-white/45">No change orders on your project.</p>;
  const approvedTotal = orders.filter((o) => o.customer_status === "approved").reduce((a, o) => a + (o.customer_price_cents ?? 0), 0);
  return (
    <div className="space-y-4">
      {approvedTotal > 0 && <p className="text-[14px] text-white/60">Approved changes so far: <span className="tabular-nums text-white">{money(approvedTotal)}</span></p>}
      {orders.map((o) => (
        <article key={o.id} className="rounded-2xl border border-white/10 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/40">Change order #{o.number}</p>
              <h2 className="mt-1.5 text-[19px] font-medium tracking-[-0.01em]">{o.title}</h2>
            </div>
            <Pill tone={o.customer_status === "pending" ? "warn" : o.customer_status === "approved" ? "ok" : "default"}>
              {o.customer_status === "pending" ? "Needs your decision" : o.customer_status === "approved" ? "Approved" : "Declined"}
            </Pill>
          </div>
          <p className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-white/80">{o.description}</p>
          {o.reason && <p className="mt-3 text-[14px] text-white/55">Why it&apos;s needed: {o.reason}</p>}
          <Photos paths={o.photo_paths ?? []} urls={urls} />
          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-2 border-t border-white/10 pt-4">
            <div>
              <p className="text-[11.5px] uppercase tracking-[0.08em] text-white/40">Price</p>
              <p className="mt-0.5 text-[22px] tabular-nums">{money(o.customer_price_cents)}</p>
            </div>
            <div>
              <p className="text-[11.5px] uppercase tracking-[0.08em] text-white/40">Schedule</p>
              <p className="mt-0.5 text-[22px]">{o.schedule_days ? `${o.schedule_days > 0 ? "+" : ""}${o.schedule_days} day${Math.abs(o.schedule_days) === 1 ? "" : "s"}` : "No change"}</p>
            </div>
          </div>
          {o.customer_status !== "pending" && o.customer_decided_at && (
            <p className="mt-4 text-[13px] text-white/45">
              {o.customer_status === "approved" ? "Approved" : "Declined"} {o.customer_signer_name ? `by ${o.customer_signer_name} ` : ""}on {shortDate(o.customer_decided_at)}.
            </p>
          )}
          {o.customer_status === "pending" && (
            <div className="mt-6 grid gap-4 border-t border-white/10 pt-5 sm:grid-cols-[1fr_auto]">
              <ActionForm action={customerDecideChangeOrder.bind(null, projectId, o.id, true)} submit={`Approve ${money(o.customer_price_cents)}`}>
                <label className="block">
                  <Label>Type your full name to approve</Label>
                  <input name="signer" required minLength={2} maxLength={200} autoComplete="name" className={inputCls} />
                </label>
                <p className="text-[12px] text-white/40">Approving adds this work and price to your contract. Your name and the time are recorded.</p>
              </ActionForm>
              <div className="sm:pt-7">
                {declining === o.id ? (
                  <ActionForm action={customerDecideChangeOrder.bind(null, projectId, o.id, false)} submit="Decline" submitVariant="outline">
                    <textarea name="note" rows={2} placeholder="Tell us why (optional)" className={inputCls} />
                  </ActionForm>
                ) : (
                  <button type="button" onClick={() => setDeclining(o.id)} className="h-11 rounded-full border border-white/20 px-5 text-[14px] text-white/70 hover:text-white">
                    Decline
                  </button>
                )}
              </div>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
