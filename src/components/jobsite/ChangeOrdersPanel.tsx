"use client";

import { useState, useTransition } from "react";
import { decideChangeOrder, submitChangeOrder, withdrawChangeOrder } from "@/app/app/jobsite/actions";
import { CO_CUSTOMER, CO_STATUS, money, shortDate, type ChangeOrderRow } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "./kit";

function NewChangeOrder({ projectId, userId, staff, onDone }: { projectId: string; userId: string; staff: boolean; onDone: () => void }) {
  return (
    <ActionForm action={submitChangeOrder.bind(null, projectId)} submit="Submit change order" onDone={onDone}>
      <label className="block">
        <Label>What extra work is needed</Label>
        <input name="title" required maxLength={200} placeholder="e.g. Replace rotted subfloor under tub" className={inputCls} />
      </label>
      <label className="block">
        <Label>Description</Label>
        <textarea name="description" required rows={3} maxLength={6000} placeholder="Scope of the added work" className={inputCls} />
      </label>
      <label className="block">
        <Label>Why it's needed</Label>
        <textarea name="reason" rows={2} maxLength={3000} placeholder="What you found, or what was requested" className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <Label>{staff ? "Labor cost" : "Additional labor"}</Label>
          <input name="labor" inputMode="decimal" placeholder="$0" className={inputCls} />
        </label>
        <label className="block">
          <Label>{staff ? "Material cost" : "Additional materials"}</Label>
          <input name="material" inputMode="decimal" placeholder="$0" className={inputCls} />
        </label>
        <label className="block">
          <Label hint="(+/−)">Schedule change, days</Label>
          <input name="schedule_days" inputMode="numeric" placeholder="0" className={inputCls} />
        </label>
      </div>
      <div>
        <Label>Photos and documents</Label>
        <SiteUpload projectId={projectId} userId={userId} accept="image/*,application/pdf" label="Add" />
      </div>
      {!staff && <p className="text-[12px] text-white/40">This is a request. The project price only changes if Model Corp. approves it and, where required, the homeowner signs off.</p>}
    </ActionForm>
  );
}

function Decide({ projectId, co, canFinance, onDone }: { projectId: string; co: ChangeOrderRow; canFinance: boolean; onDone: () => void }) {
  const cost = co.labor_cents + co.material_cents;
  if (!canFinance)
    return (
      <div className="mt-4 border-t border-white/10 pt-4 text-[13px] text-white/55">
        {co.status === "submitted" ? (
          <ActionForm action={decideChangeOrder.bind(null, projectId, co.id, "review")} submit="Mark under review" submitVariant="outline" onDone={onDone} />
        ) : (
          "The owner or an admin approves change orders."
        )}
      </div>
    );
  return (
    <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 lg:grid-cols-2">
      <ActionForm action={decideChangeOrder.bind(null, projectId, co.id, "approve")} submit="Approve" onDone={onDone}>
        <label className="block">
          <Label hint={`(contractor cost ${money(cost)})`}>Price to the customer</Label>
          <input name="customer_price" required inputMode="decimal" defaultValue={(Math.round((cost / 0.85) / 100)).toString()} className={inputCls} />
        </label>
        <label className="flex items-start gap-2 text-[13px] text-white/70">
          <input type="checkbox" name="needs_customer" defaultChecked className="mt-0.5" />
          The homeowner must approve this before it changes the contract (recommended when the price or schedule changes).
        </label>
        <input name="note" placeholder="Note to the contractor (optional)" className={inputCls} />
      </ActionForm>
      <ActionForm action={decideChangeOrder.bind(null, projectId, co.id, "reject")} submit="Reject" submitVariant="outline" onDone={onDone}>
        <textarea name="note" rows={3} placeholder="Why it's rejected" className={inputCls} />
      </ActionForm>
    </div>
  );
}

export function ChangeOrdersPanel({
  mode,
  projectId,
  userId,
  orders,
  urls,
  contractorNames = {},
  canFinance = false,
}: {
  mode: "staff" | "contractor";
  projectId: string;
  userId: string;
  orders: ChangeOrderRow[];
  urls: Record<string, string>;
  contractorNames?: Record<string, string>;
  canFinance?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [deciding, setDeciding] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[13.5px] text-white/50">
          {mode === "contractor" ? "Found something outside the agreed scope? Request a change order before doing the extra work." : "Extra work requested by contractors or added by Model Corp. Approving sets the customer price; money is booked once the customer signs off."}
        </p>
        <button type="button" onClick={() => setAdding((a) => !a)} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black">
          {adding ? "Close" : "+ Change order"}
        </button>
      </div>
      {adding && (
        <div className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <NewChangeOrder projectId={projectId} userId={userId} staff={mode === "staff"} onDone={() => setAdding(false)} />
        </div>
      )}
      {err && <p className="mt-3 text-[13px] text-red-300">{err}</p>}
      {orders.length === 0 && !adding ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">No change orders.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((co) => {
            const open = ["submitted", "under_review"].includes(co.status);
            return (
              <li key={co.id} className="rounded-2xl border border-white/10 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[15.5px] font-medium">
                      #{co.number} · {co.title}
                    </p>
                    <p className="mt-1 text-[12.5px] text-white/45">
                      {[mode === "staff" ? (co.contractor_id ? (contractorNames[co.contractor_id] ?? "Contractor") : "Model Corp.") : null, shortDate(co.created_at), co.schedule_days ? `${co.schedule_days > 0 ? "+" : ""}${co.schedule_days} days` : null].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone={co.status === "approved" ? "ok" : open ? "warn" : "default"}>{CO_STATUS[co.status] ?? co.status}</Pill>
                    {co.status === "approved" && <Pill tone={co.customer_status === "pending" ? "warn" : co.customer_status === "declined" ? "default" : "ok"}>{CO_CUSTOMER[co.customer_status]}</Pill>}
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-white/75">{co.description}</p>
                {co.reason && <p className="mt-2 text-[13px] text-white/55">Why: {co.reason}</p>}
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
                  <span className="text-white/55">
                    Labor <span className="tabular-nums text-white">{money(co.labor_cents)}</span>
                  </span>
                  <span className="text-white/55">
                    Materials <span className="tabular-nums text-white">{money(co.material_cents)}</span>
                  </span>
                  {mode === "staff" && co.customer_price_cents != null && (
                    <span className="text-white/55">
                      Customer price <span className="tabular-nums text-white">{money(co.customer_price_cents)}</span>
                    </span>
                  )}
                </div>
                {co.review_note && <p className="mt-2 text-[13px] text-white/60">Model Corp.: {co.review_note}</p>}
                {co.customer_signer_name && <p className="mt-2 text-[12.5px] text-white/45">Customer: {co.customer_signer_name}, {shortDate(co.customer_decided_at)}</p>}
                <Photos paths={co.photo_paths} urls={urls} />
                <div className="mt-4 flex flex-wrap gap-3 text-[13px]">
                  {mode === "staff" && open && (
                    <button type="button" onClick={() => setDeciding(deciding === co.id ? null : co.id)} className="h-9 rounded-full bg-white px-4 font-medium text-black">
                      {deciding === co.id ? "Close" : "Decide"}
                    </button>
                  )}
                  {open && (mode === "staff" || co.contractor_id) && (
                    <button type="button" disabled={pending} onClick={() => confirm("Withdraw this change order?") && start(async () => setErr((await withdrawChangeOrder(projectId, co.id))?.error ?? null))} className="text-white/45 hover:text-white">
                      Withdraw
                    </button>
                  )}
                </div>
                {mode === "staff" && deciding === co.id && <Decide projectId={projectId} co={co} canFinance={canFinance} onDone={() => setDeciding(null)} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
