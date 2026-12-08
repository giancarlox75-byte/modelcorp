"use client";

import { useState } from "react";
import { decideInvoice, submitInvoice } from "@/app/app/jobsite/actions";
import { INVOICE_STATUS, money, shortDate, type ContractorMoney, type InvoiceRow } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "./kit";

export function MoneySummary({ m }: { m: ContractorMoney | null }) {
  if (!m) return null;
  const rows: [string, number | null][] = [
    ["Agreed contract", m.agreed_cents],
    ["Approved change orders", m.changes_cents],
    ["Invoiced", m.invoiced_cents],
    ["Paid", m.paid_cents],
    ["Pending payment", Math.max(0, m.approved_cents - m.paid_cents)],
    ["Remaining balance", m.remaining_cents],
  ];
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 sm:grid-cols-3">
      {rows.map(([l, v]) => (
        <div key={l} className="bg-ink p-4">
          <p className="text-[11.5px] uppercase tracking-[0.08em] text-white/40">{l}</p>
          <p className="mt-1 text-[20px] tabular-nums tracking-[-0.02em]">{money(v)}</p>
        </div>
      ))}
    </div>
  );
}

export function InvoicesPanel({
  mode,
  projectId,
  userId,
  invoices,
  urls,
  contractorNames = {},
  canFinance = false,
  partner = false,
}: {
  mode: "staff" | "contractor";
  projectId: string;
  userId: string;
  invoices: InvoiceRow[];
  urls: Record<string, string>;
  contractorNames?: Record<string, string>;
  canFinance?: boolean;
  /** The partner contractor holds the contract: the homeowner pays it directly. */
  partner?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div>
      {mode === "contractor" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[13.5px] text-white/50">Submit invoices with backup (photos, receipts, lien waivers). Model Corp. reviews each one before it is approved for payment.</p>
          <button type="button" onClick={() => setAdding((a) => !a)} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black">
            {adding ? "Close" : "+ Invoice"}
          </button>
        </div>
      )}
      {mode === "staff" && partner && <p className="text-[13px] text-white/50">The partner contractor holds this contract, so the homeowner pays it directly. Approving here records that the invoice matches completed work; it doesn&apos;t schedule a payment from Model Corp.</p>}
      {adding && (
        <div className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <ActionForm action={submitInvoice.bind(null, projectId)} submit="Submit invoice" onDone={() => setAdding(false)}>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block">
                <Label>Invoice number</Label>
                <input name="invoice_number" maxLength={60} className={inputCls} />
              </label>
              <label className="block">
                <Label>Amount</Label>
                <input name="amount" required inputMode="decimal" placeholder="$0.00" className={inputCls} />
              </label>
              <label className="block">
                <Label>Due</Label>
                <input type="date" name="due_on" className={`${inputCls} [color-scheme:dark]`} />
              </label>
            </div>
            <label className="block">
              <Label>What it covers</Label>
              <textarea name="description" required rows={2} maxLength={3000} placeholder="e.g. Rough plumbing and inspection, 40% milestone" className={inputCls} />
            </label>
            <div>
              <Label>Invoice and backup</Label>
              <SiteUpload projectId={projectId} userId={userId} name="files" accept="image/*,application/pdf" label="Attach" />
            </div>
          </ActionForm>
        </div>
      )}
      {invoices.length === 0 && !adding ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">No invoices yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {invoices.map((inv) => (
            <li key={inv.id} className="rounded-2xl border border-white/10 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[15.5px] font-medium tabular-nums">
                    {money(inv.amount_cents)}
                    {inv.invoice_number && <span className="ml-2 text-[13px] font-normal text-white/50">#{inv.invoice_number}</span>}
                  </p>
                  <p className="mt-1 text-[12.5px] text-white/45">
                    {[mode === "staff" ? contractorNames[inv.contractor_id] : null, `Submitted ${shortDate(inv.created_at)}`, inv.due_on ? `due ${shortDate(inv.due_on)}` : null, inv.paid_on ? `paid ${shortDate(inv.paid_on)}` : null].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <Pill tone={inv.status === "paid" ? "ok" : inv.status === "approved" ? "solid" : inv.status === "submitted" ? "warn" : "default"}>{INVOICE_STATUS[inv.status] ?? inv.status}</Pill>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-[14px] text-white/75">{inv.description}</p>
              {inv.review_note && <p className="mt-2 text-[13px] text-white/60">Model Corp.: {inv.review_note}</p>}
              <Photos paths={inv.file_paths} urls={urls} />
              {mode === "staff" && canFinance && ["submitted", "approved"].includes(inv.status) && (
                <div className="mt-4">
                  <button type="button" onClick={() => setOpen(open === inv.id ? null : inv.id)} className="h-9 rounded-full bg-white px-4 text-[13px] font-medium text-black">
                    {open === inv.id ? "Close" : inv.status === "submitted" ? "Review" : "Record payment"}
                  </button>
                </div>
              )}
              {mode === "staff" && !canFinance && inv.status === "submitted" && <p className="mt-3 text-[12.5px] text-white/40">The owner or an admin approves invoices.</p>}
              {open === inv.id && inv.status === "submitted" && (
                <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 lg:grid-cols-2">
                  <ActionForm action={decideInvoice.bind(null, projectId, inv.id, "approve")} submit="Approve for payment" onDone={() => setOpen(null)}>
                    <p className="text-[12.5px] text-white/50">Confirm the work is complete and the backup matches before approving.</p>
                    <input name="note" placeholder="Note (optional)" className={inputCls} />
                  </ActionForm>
                  <ActionForm action={decideInvoice.bind(null, projectId, inv.id, "reject")} submit="Reject" submitVariant="outline" onDone={() => setOpen(null)}>
                    <textarea name="note" required rows={2} placeholder="Why it's rejected" className={inputCls} />
                  </ActionForm>
                </div>
              )}
              {open === inv.id && inv.status === "approved" && (
                <div className="mt-4 border-t border-white/10 pt-4">
                  <ActionForm action={decideInvoice.bind(null, projectId, inv.id, "paid")} submit="Mark paid" onDone={() => setOpen(null)}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <Label>Paid on</Label>
                        <input type="date" name="paid_on" required defaultValue={new Date().toISOString().slice(0, 10)} className={`${inputCls} [color-scheme:dark]`} />
                      </label>
                      <label className="block">
                        <Label>Method</Label>
                        <select name="method" className={inputCls}>
                          {["check", "ach", "wire", "card", "cash", "other"].map((m) => (
                            <option key={m} value={m}>
                              {m.toUpperCase() === "ACH" ? "ACH" : m[0].toUpperCase() + m.slice(1)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <Label>Reference</Label>
                        <input name="reference" placeholder="Check #, transfer ID" className={inputCls} />
                      </label>
                    </div>
                  </ActionForm>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
