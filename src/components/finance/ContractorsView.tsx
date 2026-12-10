"use client";

import Link from "next/link";

import { useActionState, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { TRADES, TRADE_LABEL, type ContractorRow, type Trade } from "@/lib/finance/types";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;
type Save = (id: string | null, prev: State, form: FormData) => Promise<State>;

const inputCls = "w-full rounded-xl border border-line-strong bg-transparent px-3.5 py-2.5 text-[14px] text-white placeholder:text-white/25 outline-none transition-colors focus:border-white";

const STATUS: Record<ContractorRow["status"], { l: string; tone: string }> = {
  pending: { l: "Not reviewed", tone: "border-line-strong text-white/50" },
  verified: { l: "Verified", tone: "border-emerald-300/25 text-emerald-200" },
  rejected: { l: "Rejected", tone: "border-red-400/30 text-red-200" },
  suspended: { l: "Suspended", tone: "border-amber-300/30 text-amber-200" },
};

function F({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">{label}</span>
      {children}
      {error && <span className="mt-1 block text-[12px] text-red-300">{error}</span>}
    </label>
  );
}

export function ContractorsView({ rows, projectCount, canEdit, save }: { rows: ContractorRow[]; projectCount: Record<string, number>; canEdit: boolean; save: Save }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [trade, setTrade] = useState<Trade | "all" | "gc">("all");
  const [q, setQ] = useState("");

  const list = useMemo(
    () =>
      rows.filter((r) => {
        if (trade === "gc" && !r.is_general_contractor) return false;
        if (trade !== "all" && trade !== "gc" && !r.trades.includes(trade)) return false;
        if (q && !`${r.business_name} ${r.contact_name ?? ""} ${r.email ?? ""}`.toLowerCase().includes(q.toLowerCase())) return false;
        return true;
      }),
    [rows, trade, q],
  );
  const usedTrades = TRADES.filter((t) => t !== "general" && rows.some((r) => r.trades.includes(t)));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search companies" className={`${inputCls} max-w-xs`} />
        {(["all", "gc", ...usedTrades] as const).map((t) => (
          <button key={t} onClick={() => setTrade(t)} className={`rounded-full border px-3.5 py-1.5 text-[12.5px] ${trade === t ? "border-white bg-white text-black" : "border-line-strong text-white/65 hover:border-white/60"}`}>
            {t === "all" ? `All ${rows.length}` : t === "gc" ? "General contractors" : TRADE_LABEL[t]}
          </button>
        ))}
        {canEdit && editing !== "new" && (
          <button onClick={() => setEditing("new")} className="ml-auto inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
            + Add contractor
          </button>
        )}
      </div>

      {editing === "new" && (
        <div className="rounded-[22px] border border-line-strong bg-ink-2 p-5 md:p-6">
          <ContractorForm id={null} save={save} onDone={() => setEditing(null)} />
        </div>
      )}

      {rows.length === 0 && editing !== "new" ? (
        <div className="rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
          <p className="text-[16px] tracking-tight">No contractors yet</p>
          <p className="mx-auto mt-2 max-w-md text-[13px] leading-relaxed text-white/45">
            Start with your partner general contractor, then add the plumbers, electricians and tile setters you use. They don't need an account: a contractor portal login can be linked later.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[22px] border border-line bg-ink-2">
          <ul className="divide-y divide-line">
            {list.map((r) =>
              editing === r.id ? (
                <li key={r.id} className="p-5 md:p-6">
                  <ContractorForm id={r.id} initial={r} save={save} onDone={() => setEditing(null)} />
                </li>
              ) : (
                <li key={r.id}>
                  <Link
                    href={`/app/contractors/${r.id}`}
                    className="grid w-full gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.03] md:grid-cols-[1.4fr_1fr_1.3fr_auto] md:items-center md:px-6"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-[15px] tracking-tight">
                        <span className="truncate">{r.business_name}</span>
                        {r.is_general_contractor && <span className="shrink-0 rounded-full border border-white/50 px-2 py-0.5 font-mono text-[9.5px] uppercase tracking-[0.1em]">GC</span>}
                      </p>
                      <p className="mt-0.5 truncate text-[12.5px] text-white/45">{r.contact_name ?? "No contact name"}</p>
                    </div>
                    <div className="min-w-0 text-[12.5px] text-white/55">
                      {r.phone && <p className="truncate">{r.phone}</p>}
                      {r.email && <p className="truncate">{r.email}</p>}
                      {!r.phone && !r.email && <p className="text-white/30">No contact details</p>}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {r.trades.length ? r.trades.map((t) => <span key={t} className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[11.5px] text-white/65">{TRADE_LABEL[t] ?? t}</span>) : <span className="text-[12px] text-white/30">No trades set</span>}
                    </div>
                    <div className="flex items-center gap-3 md:justify-end">
                      {projectCount[r.id] ? <span className="font-mono text-[11px] text-white/40">{projectCount[r.id]} project{projectCount[r.id] === 1 ? "" : "s"}</span> : null}
                      <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${STATUS[r.status].tone}`}>{STATUS[r.status].l}</span>
                    </div>
                  </Link>
                </li>
              ),
            )}
            {list.length === 0 && <li className="px-6 py-8 text-center text-[13px] text-white/40">No contractors match.</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ContractorForm({ id, initial, save, onDone }: { id: string | null; initial?: ContractorRow & { service_areas?: string[] }; save: Save; onDone?: () => void }) {
  const [state, action, pending] = useActionState(save.bind(null, id), undefined);
  const fe = state?.fieldErrors ?? {};
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    if (state?.ok) doneRef.current?.();
  }, [state]);

  return (
    <form action={action} className="space-y-4">
      <p className="text-[15px] tracking-tight">{id ? `Edit ${initial?.business_name}` : "New contractor"}</p>
      <div className="grid gap-3 md:grid-cols-2">
        <F label="Company name" error={fe.business_name}>
          <input name="business_name" defaultValue={initial?.business_name ?? ""} className={inputCls} maxLength={160} required />
        </F>
        <F label="Contact person" error={fe.contact_name}>
          <input name="contact_name" defaultValue={initial?.contact_name ?? ""} className={inputCls} maxLength={120} />
        </F>
        <F label="Phone" error={fe.phone}>
          <input name="phone" type="tel" defaultValue={initial?.phone ?? ""} className={inputCls} maxLength={40} />
        </F>
        <F label="Email" error={fe.email}>
          <input name="email" type="email" defaultValue={initial?.email ?? ""} className={inputCls} maxLength={200} />
        </F>
      </div>
      <label className="flex items-start gap-3 rounded-2xl border border-line-strong px-4 py-3.5">
        <input type="checkbox" name="is_general_contractor" defaultChecked={initial?.is_general_contractor ?? false} className="mt-0.5 accent-white" />
        <span>
          <span className="block text-[14px]">Licensed general contractor</span>
          <span className="mt-0.5 block text-[12px] text-white/45">Can be assigned as prime contractor on a project.</span>
        </span>
      </label>
      <fieldset>
        <legend className="mb-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/45">Trades</legend>
        <div className="flex flex-wrap gap-1.5">
          {TRADES.map((t) => (
            <label key={t} className="cursor-pointer">
              <input type="checkbox" name="trades" value={t} defaultChecked={initial?.trades.includes(t)} className="peer sr-only" />
              <span className="inline-block rounded-full border border-line-strong px-3 py-1.5 text-[12.5px] text-white/65 transition-colors peer-checked:border-white peer-checked:bg-white peer-checked:text-black peer-focus-visible:ring-1 peer-focus-visible:ring-white">
                {TRADE_LABEL[t]}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-3 md:grid-cols-3">
        <F label="License number" error={fe.license_number}>
          <input name="license_number" defaultValue={initial?.license_number ?? ""} className={inputCls} maxLength={80} />
        </F>
        <F label="License state / issuer" error={fe.license_state}>
          <input name="license_state" defaultValue={initial?.license_state ?? ""} className={inputCls} maxLength={40} />
        </F>
        <F label="Business address" error={fe.address}>
          <input name="address" defaultValue={initial?.address ?? ""} className={inputCls} maxLength={300} />
        </F>
        <F label="Insurance carrier" error={fe.insurance_carrier}>
          <input name="insurance_carrier" defaultValue={initial?.insurance_carrier ?? ""} className={inputCls} maxLength={120} />
        </F>
        <F label="Insurance expires" error={fe.insurance_expires_on}>
          <input type="date" name="insurance_expires_on" defaultValue={initial?.insurance_expires_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </F>
      </div>
      <p className="text-[12px] text-white/40">License, insurance and address print on proposals where this contractor holds the contract. Check the license with your state&apos;s lookup before verifying.</p>
      <div className="grid gap-3 md:grid-cols-[240px_1fr]">
        <F label="Credentials" error={fe.status}>
          <select name="status" defaultValue={initial?.status ?? "pending"} className={`${inputCls} appearance-none bg-ink-2`}>
            <option value="pending">Not reviewed</option>
            <option value="verified">Verified: license &amp; insurance checked</option>
            <option value="suspended">Suspended</option>
            <option value="rejected">Rejected</option>
          </select>
        </F>
        <F label="Service areas (cities or ZIP codes, comma-separated)" error={fe.service_areas}>
          <input name="service_areas" defaultValue={(initial?.service_areas ?? []).join(", ")} className={inputCls} maxLength={1000} />
        </F>
        <F label="Internal notes (never shown to the contractor)" error={fe.notes}>
          <input name="notes" defaultValue={initial?.notes ?? ""} placeholder="Internal only: rates, references, how they work…" className={inputCls} maxLength={4000} />
        </F>
      </div>
      {initial?.profile_id && <p className="text-[12px] text-white/40">Linked to a portal login.</p>}
      {state?.error && <p className="rounded-xl border border-red-400/40 px-3.5 py-2.5 text-[13px] text-red-200">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black disabled:opacity-50">
          {pending ? "Saving…" : id ? "Save changes" : "Add contractor"}
        </button>
        <button type="button" onClick={onDone} className="h-10 px-4 text-[13.5px] text-white/55 hover:text-white">
          Cancel
        </button>
      </div>
    </form>
  );
}
