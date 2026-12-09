"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { QuoteForm } from "./QuoteForm";
import { ASSIGNMENT_STATUS, QUOTE_STATUS, type QuoteInput, type QuoteItem } from "@/lib/bids/types";
import { TRADE_LABEL, money, type Trade } from "@/lib/finance/types";
import { threadHref } from "@/lib/messages";
import type { BidResult, InviteState } from "@/app/app/bids/actions";

export interface BidRow {
  id: string;
  contractor_id: string;
  status: string;
  scope: string | null;
  bid_due_on: string | null;
  created_at: string;
  responded_at: string | null;
  contractor: { name: string; hasLogin: boolean; gc: boolean };
  quote: {
    id: string;
    status: string;
    revision: number;
    line_items: QuoteItem[];
    total_cents: number;
    notes: string | null;
    exclusions: string | null;
    valid_until: string | null;
    start_available_on: string | null;
    duration_days: number | null;
    measurements_verified: boolean;
    submitted_at: string | null;
    entered_by: string | null;
  } | null;
}

interface Props {
  projectId: string;
  rows: BidRow[];
  contractors: { id: string; name: string; hasLogin: boolean; verified: boolean; gc: boolean; trades?: string[] }[];
  /** Specialties that match the project's services; matching contractors are listed first. */
  suggestedTrades?: string[];
  defaultScope: string;
  costEstimate: number | null;
  customerPrice: number | null;
  customerPriceSigned: boolean;
  actions: {
    invite: (s: InviteState, f: FormData) => Promise<InviteState>;
    update: (assignmentId: string, scope: string, due: string | null) => Promise<BidResult>;
    record: (assignmentId: string, q: QuoteInput) => Promise<BidResult>;
    award: (quoteId: string, declineOthers: boolean) => Promise<BidResult>;
    decline: (quoteId: string) => Promise<BidResult>;
    remove: (assignmentId: string) => Promise<BidResult>;
  };
}

const input = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[15px] text-white placeholder:text-white/25 outline-none focus:border-white";
const lab = "font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45";
const d = (s: string | null) => (s ? new Date(`${s.slice(0, 10)}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");

function InviteForm({ contractors: all, defaultScope, invite, suggestedTrades = [] }: Pick<Props, "contractors" | "defaultScope" | "suggestedTrades"> & { invite: Props["actions"]["invite"] }) {
  const [state, action, pending] = useActionState(invite, undefined);
  const [trade, setTrade] = useState("");
  const usedTrades = [...new Set(all.flatMap((c) => c.trades ?? []))].sort((a, b) => (TRADE_LABEL[a as Trade] ?? a).localeCompare(TRADE_LABEL[b as Trade] ?? b));
  const matches = (c: (typeof all)[number]) => (c.trades ?? []).some((t) => suggestedTrades.includes(t));
  const contractors = all.filter((c) => !trade || (c.trades ?? []).includes(trade)).sort((a, b) => Number(matches(b)) - Number(matches(a)));
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
  const in10 = new Date(Date.now() + 10 * 86400_000).toISOString().slice(0, 10);
  if (all.length === 0)
    return (
      <p className="text-[14px] text-white/55">
        Every contractor in your directory is already on this project. <Link href="/app/contractors" className="underline underline-offset-2">Add a contractor</Link>.
      </p>
    );
  return (
    <form ref={form} action={action} className="space-y-4">
      {usedTrades.length > 0 && (
        <label className="block">
          <span className={lab}>Specialty</span>
          <select value={trade} onChange={(e) => setTrade(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`}>
            <option value="">All specialties</option>
            {usedTrades.map((t) => (
              <option key={t} value={t}>
                {TRADE_LABEL[t as Trade] ?? t}
                {suggestedTrades.includes(t) ? " · matches this project" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid gap-4 sm:grid-cols-[1fr_200px]">
        <label className="block">
          <span className={lab}>Contractor</span>
          <select name="contractor_id" required className={`${input} mt-2 [color-scheme:dark]`} defaultValue="">
            <option value="" disabled>
              Choose…
            </option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {matches(c) ? "★ " : ""}
                {c.name}
                {c.gc ? " · GC" : ""}
                {c.trades?.length ? ` · ${c.trades.map((t) => TRADE_LABEL[t as Trade] ?? t).slice(0, 3).join(", ")}` : ""}
                {c.verified ? "" : " · not verified"}
                {c.hasLogin ? "" : " · no login"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={lab}>Bid due</span>
          <input type="date" name="bid_due_on" defaultValue={in10} className={`${input} mt-2 [color-scheme:dark]`} />
        </label>
      </div>
      <label className="block">
        <span className={lab}>Scope to price · one item per line · shared with the contractor</span>
        <textarea name="scope" rows={8} defaultValue={defaultScope} required maxLength={20000} className={`${input} mt-2 leading-relaxed`} placeholder="Demo existing vanity and floor tile…" />
      </label>
      <p className="text-[12.5px] text-white/40">The contractor sees this scope, the measurements, the floor plan and quantities from the design. They never see your estimate, the customer&apos;s price or contact details. The address is shared once they agree to bid.</p>
      {state?.error && <p className="text-[13px] text-red-300">{state.error}</p>}
      {state?.ok && <p className="text-[13px] text-white/70">Invitation added. Contractors with a login see it under Bids. For one without a login, send them the scope yourself and record their quote here.</p>}
      <button disabled={pending} className="h-11 rounded-full bg-white px-6 text-[13.5px] font-medium text-black disabled:opacity-40">
        {pending ? "Inviting…" : "Invite to bid"}
      </button>
    </form>
  );
}

function BidCard({ row, projectId, costEstimate, customerPrice, actions, anyAwarded }: { row: BidRow; projectId: string; costEstimate: number | null; customerPrice: number | null; actions: Props["actions"]; anyAwarded: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"view" | "record" | "scope">("view");
  const [scope, setScope] = useState(row.scope ?? "");
  const [due, setDue] = useState(row.bid_due_on ?? "");
  const [declineOthers, setDeclineOthers] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [pending, go] = useTransition();
  const q = row.quote;
  const run = (f: () => Promise<BidResult>, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    go(async () => {
      setErr(null);
      const r = await f();
      if (!r.ok) setErr(r.error);
      else {
        setMode("view");
        router.refresh();
      }
    });
  };
  const vsEst = q && costEstimate ? (q.total_cents - costEstimate) / costEstimate : null;
  const margin = q && customerPrice ? (customerPrice - q.total_cents) / customerPrice : null;
  const statusLabel = q && row.status !== "active" ? QUOTE_STATUS[q.status] : ASSIGNMENT_STATUS[row.status];

  return (
    <div className={`rounded-[22px] border ${row.status === "active" ? "border-emerald-400/40" : "border-line"} bg-ink-2`}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="grid w-full grid-cols-2 items-center gap-4 px-5 py-4 text-left md:grid-cols-[1.6fr_1fr_1fr_1fr_1fr]">
        <div className="min-w-0">
          <p className="truncate text-[15px]">
            {row.contractor.name}
            {row.contractor.gc && <span className="ml-2 font-mono text-[10px] text-white/40">GC</span>}
          </p>
          <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/45">{statusLabel}</p>
        </div>
        <p className="text-right text-[17px] tabular-nums md:text-left">{q ? money(q.total_cents) : "—"}</p>
        <p className="text-[12.5px] text-white/55">
          <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">vs estimate</span>
          {vsEst == null ? "—" : `${vsEst > 0 ? "+" : ""}${(vsEst * 100).toFixed(1)}%`}
        </p>
        <p className={`text-[12.5px] ${margin != null && margin < 0.15 ? "text-red-300" : "text-white/55"}`}>
          <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">your margin</span>
          {margin == null ? "—" : `${(margin * 100).toFixed(1)}%`}
        </p>
        <p className="text-[12.5px] text-white/55">
          <span className="block font-mono text-[10px] uppercase tracking-[0.1em] text-white/35">start · days</span>
          {q ? `${q.start_available_on ? d(q.start_available_on) : "—"} · ${q.duration_days ?? "—"}` : row.bid_due_on ? `due ${d(row.bid_due_on)}` : "—"}
        </p>
      </button>

      {open && (
        <div className="border-t border-line px-5 py-5">
          {mode === "view" && (
            <>
              {q ? (
                <div>
                  <ul className="divide-y divide-line">
                    {q.line_items.map((it, i) => (
                      <li key={i} className="flex justify-between gap-4 py-2 text-[14px]">
                        <span>
                          {it.description}
                          <span className="ml-2 font-mono text-[10.5px] text-white/35">{TRADE_LABEL[(it.trade ?? "general") as Trade] ?? it.trade}</span>
                        </span>
                        <span className="tabular-nums">{money(it.amount_cents, { cents: true })}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-4 grid gap-4 text-[13px] text-white/60 sm:grid-cols-2">
                    {q.exclusions && (
                      <p className="whitespace-pre-wrap">
                        <span className={`${lab} block`}>Not included</span>
                        {q.exclusions}
                      </p>
                    )}
                    {q.notes && (
                      <p className="whitespace-pre-wrap">
                        <span className={`${lab} block`}>Notes</span>
                        {q.notes}
                      </p>
                    )}
                  </div>
                  <p className="mt-4 font-mono text-[11px] text-white/40">
                    Rev. {q.revision} · submitted {d(q.submitted_at)}
                    {q.valid_until && ` · valid until ${d(q.valid_until)}`} · measurements {q.measurements_verified ? "verified on site" : "not verified"}
                    {q.entered_by && " · entered by staff"}
                  </p>
                </div>
              ) : (
                <p className="text-[14px] text-white/50">{row.status === "declined" ? "Declined the invitation." : row.contractor.hasLogin ? "No quote yet." : "No quote yet. This contractor has no login: send them the scope and record their quote when it arrives."}</p>
              )}

              {q?.status === "submitted" && !anyAwarded && (
                <div className="mt-5 flex flex-wrap items-center gap-4 border-t border-line pt-5">
                  <button disabled={pending} onClick={() => run(() => actions.award(q.id, declineOthers), `Award the job to ${row.contractor.name} for ${money(q.total_cents)}?${row.contractor.gc ? " Next, build the proposal from this quote." : " This books it as a committed cost."}`)} className="h-11 rounded-full bg-white px-6 text-[13.5px] font-medium text-black disabled:opacity-40">
                    Award · {money(q.total_cents)}
                  </button>
                  <label className="flex items-center gap-2 text-[13px] text-white/60">
                    <input type="checkbox" checked={declineOthers} onChange={(e) => setDeclineOthers(e.target.checked)} className="accent-white" />
                    Mark the other quotes not selected
                  </label>
                  <button disabled={pending} onClick={() => run(() => actions.decline(q.id), "Mark this quote not selected?")} className="ml-auto text-[13px] text-white/50 hover:text-red-200">
                    Not selected
                  </button>
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-5">
                <Link href={`/app/bids/${row.id}`} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
                  Contractor&apos;s view
                </Link>
                {row.contractor.hasLogin && (
                  <Link href={threadHref(projectId, row.contractor_id)} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
                    Message
                  </Link>
                )}
                {(!q || q.status === "submitted" || q.status === "withdrawn" || q.status === "draft") && row.status !== "active" && (
                  <button onClick={() => setMode("record")} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
                    {q ? "Enter revised quote" : "Record a quote"}
                  </button>
                )}
                {row.status !== "active" && (
                  <button onClick={() => setMode("scope")} className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] text-white/80 hover:border-white">
                    Edit scope
                  </button>
                )}
                {!q && row.status !== "active" && (
                  <button disabled={pending} onClick={() => run(() => actions.remove(row.id), `Remove ${row.contractor.name} from this project's bids?`)} className="ml-auto text-[12.5px] text-white/40 hover:text-red-200">
                    Remove
                  </button>
                )}
              </div>
            </>
          )}

          {mode === "record" && (
            <div>
              <p className="mb-5 text-[14px] text-white/60">Enter the quote {row.contractor.name} sent by email, text or on paper. Keep their original with your records.</p>
              <QuoteForm
                staffEntry
                initial={q ? { items: q.line_items, notes: q.notes ?? "", exclusions: q.exclusions ?? "", measurements_verified: q.measurements_verified, valid_until: q.valid_until, start_available_on: q.start_available_on, duration_days: q.duration_days } : null}
                submit={(input) => actions.record(row.id, input)}
                submitLabel="Save quote"
                onDone={() => setMode("view")}
              />
              <button onClick={() => setMode("view")} className="mt-4 text-[13px] text-white/50 hover:text-white">
                Cancel
              </button>
            </div>
          )}

          {mode === "scope" && (
            <div className="space-y-4">
              <label className="block">
                <span className={lab}>Scope</span>
                <textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={8} className={`${input} mt-2`} />
              </label>
              <label className="block max-w-[220px]">
                <span className={lab}>Bid due</span>
                <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`} />
              </label>
              <div className="flex gap-3">
                <button disabled={pending} onClick={() => run(() => actions.update(row.id, scope, due || null))} className="h-10 rounded-full bg-white px-5 text-[13px] font-medium text-black disabled:opacity-40">
                  Save
                </button>
                <button onClick={() => setMode("view")} className="text-[13px] text-white/50 hover:text-white">
                  Cancel
                </button>
              </div>
            </div>
          )}
          {err && <p className="mt-4 text-[13px] text-red-300">{err}</p>}
        </div>
      )}
    </div>
  );
}

export function BidsBoard({ projectId, rows, contractors, defaultScope, costEstimate, customerPrice, customerPriceSigned, actions, suggestedTrades }: Props) {
  const quoted = rows.filter((r) => r.quote && ["submitted", "accepted"].includes(r.quote.status));
  const low = quoted.length ? Math.min(...quoted.map((r) => r.quote!.total_cents)) : null;
  const anyAwarded = rows.some((r) => r.status === "active");
  const [inviting, setInviting] = useState(rows.length === 0);

  return (
    <div className="grid gap-8 lg:grid-cols-12">
      <div className="space-y-4 lg:col-span-8">
        {rows.length === 0 && <p className="rounded-[22px] border border-line p-8 text-center text-[14px] text-white/50">No contractors invited yet.</p>}
        {rows.map((r) => (
          <BidCard key={r.id} row={r} projectId={projectId} costEstimate={costEstimate} customerPrice={customerPrice} actions={actions} anyAwarded={anyAwarded} />
        ))}
        <div className="rounded-[22px] border border-dashed border-line-strong p-5">
          {inviting ? (
            <InviteForm contractors={contractors} defaultScope={defaultScope} invite={actions.invite} suggestedTrades={suggestedTrades} />
          ) : (
            <button onClick={() => setInviting(true)} className="text-[14px] text-white/70 hover:text-white">
              + Invite a contractor to bid
            </button>
          )}
        </div>
      </div>
      <aside className="space-y-4 lg:col-span-4">
        <div className="rounded-[22px] border border-line p-5">
          <p className="eyebrow">Compare</p>
          <div className="mt-4 space-y-3 text-[14px]">
            <div className="flex justify-between">
              <span className="text-white/55">Your cost estimate</span>
              <span className="tabular-nums">{money(costEstimate)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/55">Customer price {customerPriceSigned ? "(signed)" : customerPrice != null ? "(proposed)" : ""}</span>
              <span className="tabular-nums">{money(customerPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/55">Lowest quote</span>
              <span className="tabular-nums">{money(low)}</span>
            </div>
            <div className="flex justify-between border-t border-line pt-3">
              <span className="text-white/55">Quotes in</span>
              <span>
                {quoted.length} of {rows.filter((r) => r.status !== "declined").length}
              </span>
            </div>
          </div>
          <p className="mt-4 text-[12px] leading-relaxed text-white/40">With a partner general contractor, build the proposal from their quote and your fee is added on top. Margin = customer price minus the quote, as a share of the customer price. Under 15% shows in red. It doesn&apos;t include materials you buy directly or other costs; see financials for the full picture.</p>
        </div>
      </aside>
    </div>
  );
}
