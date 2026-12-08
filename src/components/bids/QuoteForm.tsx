"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { TRADES, TRADE_LABEL } from "@/lib/finance/types";
import type { QuoteInput, QuoteItem } from "@/lib/bids/types";
import type { BidResult } from "@/app/app/bids/actions";

const input = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[15px] text-white placeholder:text-white/25 outline-none focus:border-white";
const lab = "font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45";
const usd = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
const toCents = (s: string) => {
  const n = Number(s.replace(/[$,\s]/g, ""));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : 0;
};

export function QuoteForm({
  initial,
  submit,
  submitLabel,
  staffEntry = false,
  onDone,
}: {
  initial?: Partial<QuoteInput> | null;
  submit: (q: QuoteInput) => Promise<BidResult>;
  submitLabel: string;
  staffEntry?: boolean;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [items, setItems] = useState<(QuoteItem & { raw: string })[]>(
    (initial?.items?.length ? initial.items : [{ description: "", trade: "general", amount_cents: 0 }]).map((i) => ({ ...i, raw: i.amount_cents ? (i.amount_cents / 100).toString() : "" })),
  );
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [exclusions, setExclusions] = useState(initial?.exclusions ?? "");
  const [verified, setVerified] = useState(initial?.measurements_verified ?? false);
  const [validUntil, setValidUntil] = useState(initial?.valid_until ?? "");
  const [start, setStart] = useState(initial?.start_available_on ?? "");
  const [duration, setDuration] = useState(initial?.duration_days ? String(initial.duration_days) : "");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [pending, go] = useTransition();
  const total = items.reduce((a, i) => a + toCents(i.raw), 0);

  const setItem = (i: number, patch: Partial<QuoteItem & { raw: string }>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const onSubmit = () =>
    go(async () => {
      setMsg(null);
      const r = await submit({
        items: items.filter((i) => i.description.trim() || toCents(i.raw)).map((i) => ({ description: i.description, trade: i.trade, amount_cents: toCents(i.raw) })),
        notes,
        exclusions,
        measurements_verified: verified,
        valid_until: validUntil || null,
        start_available_on: start || null,
        duration_days: duration ? Math.round(Number(duration)) || null : null,
      });
      if (!r.ok) return setMsg({ tone: "err", text: r.error });
      setMsg({ tone: "ok", text: staffEntry ? "Quote recorded." : "Quote submitted. The Model Corp. team will review it and message you here." });
      router.refresh();
      onDone?.();
    });

  return (
    <div className="space-y-6">
      <div>
        <span className={lab}>Line items · total {usd(total)}</span>
        <div className="mt-3 space-y-2">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_170px_150px_auto]">
              <input value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} maxLength={300} placeholder="e.g. Demo existing kitchen and haul away" className={`${input} col-span-2 text-[14px] sm:col-span-1`} />
              <select value={it.trade ?? "general"} onChange={(e) => setItem(i, { trade: e.target.value })} className={`${input} text-[14px] [color-scheme:dark]`}>
                {TRADES.map((t) => (
                  <option key={t} value={t}>
                    {TRADE_LABEL[t]}
                  </option>
                ))}
              </select>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/35">$</span>
                <input inputMode="decimal" value={it.raw} onChange={(e) => setItem(i, { raw: e.target.value })} placeholder="0" className={`${input} pl-7 text-right text-[14px] tabular-nums`} />
              </div>
              <button type="button" onClick={() => setItems((xs) => (xs.length > 1 ? xs.filter((_, j) => j !== i) : xs))} className="px-2 text-white/35 hover:text-white" aria-label="Remove line">
                ×
              </button>
            </div>
          ))}
          <button type="button" onClick={() => setItems((xs) => [...xs, { description: "", trade: "general", amount_cents: 0, raw: "" }])} className="text-[12.5px] text-white/55 hover:text-white">
            + Add line
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <label className="block">
          <span className={lab}>Earliest start</span>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`} />
        </label>
        <label className="block">
          <span className={lab}>Duration (working days)</span>
          <input type="number" min={1} max={730} value={duration} onChange={(e) => setDuration(e.target.value)} className={`${input} mt-2`} />
        </label>
        <label className="block">
          <span className={lab}>Price valid until</span>
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={`${input} mt-2 [color-scheme:dark]`} />
        </label>
      </div>

      <label className="block">
        <span className={lab}>Not included</span>
        <textarea value={exclusions} onChange={(e) => setExclusions(e.target.value)} rows={3} maxLength={4000} placeholder="Permit fees, drywall repair outside the work area…" className={`${input} mt-2`} />
      </label>
      <label className="block">
        <span className={lab}>Notes</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} maxLength={4000} placeholder="Assumptions, questions, alternates" className={`${input} mt-2`} />
      </label>
      <label className="flex items-start gap-3 text-[14px] text-white/75">
        <input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} className="mt-1 accent-white" />
        <span>{staffEntry ? "The contractor verified the measurements on site." : "I verified the measurements on site (or my price allows for the measurements shown)."}</span>
      </label>

      {msg && <p className={`rounded-xl border px-4 py-3 text-[13.5px] ${msg.tone === "err" ? "border-red-400/40 text-red-200" : "border-line-strong text-white/80"}`}>{msg.text}</p>}
      <button type="button" disabled={pending || total <= 0} onClick={onSubmit} className="h-12 rounded-full bg-white px-7 text-[14px] font-medium text-black disabled:opacity-40">
        {pending ? "Saving…" : `${submitLabel} · ${usd(total)}`}
      </button>
    </div>
  );
}
