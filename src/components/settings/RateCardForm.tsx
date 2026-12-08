"use client";

import { useActionState, useMemo, useState } from "react";
import type { RateCardState } from "@/app/app/settings/rates/actions";
import { UNIT_LABEL, type RATE_GROUPS } from "@/lib/estimate/rate-labels";
import { Button, Notice, Spinner } from "@/components/ui/form";

type Groups = typeof RATE_GROUPS;

const show = (v: number, pct: boolean) => (pct ? String(Math.round(v * 10000) / 100) : String(v));

export function RateCardForm({
  groups,
  defaults,
  overrides,
  reviewedOn,
  note,
  canEdit,
  action,
}: {
  groups: Groups;
  defaults: Record<string, Record<string, number>>;
  overrides: Record<string, number>;
  reviewedOn: string;
  note: string;
  canEdit: boolean;
  action: (s: RateCardState, f: FormData) => Promise<RateCardState>;
}) {
  const [state, formAction, pending] = useActionState<RateCardState, FormData>(action, undefined);
  const [query, setQuery] = useState("");
  const [onlyChanged, setOnlyChanged] = useState(false);
  const changedCount = Object.keys(overrides).length;
  const q = query.trim().toLowerCase();
  const visible = useMemo(
    () =>
      groups.map((g) => ({
        ...g,
        keys: Object.entries(g.rates).filter(([k, m]) => (!q || m.label.toLowerCase().includes(q) || g.title.toLowerCase().includes(q)) && (!onlyChanged || `${g.table}.${k}` in overrides)),
      })),
    [groups, q, onlyChanged, overrides],
  );

  return (
    <form action={formAction} className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search rates"
          className="h-10 min-w-[220px] flex-1 rounded-full border border-white/15 bg-black px-4 text-[14px] outline-none focus:border-white/50"
        />
        <label className="flex items-center gap-2 text-[13px] text-white/60">
          <input type="checkbox" checked={onlyChanged} onChange={(e) => setOnlyChanged(e.target.checked)} />
          Only your rates ({changedCount})
        </label>
        <p className="text-[12.5px] text-white/40">{reviewedOn ? `Last reviewed ${new Date(`${reviewedOn}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}` : "Not reviewed yet: these are the built-in starting rates."}</p>
      </div>

      {visible.map((g) => (
        // Hidden groups stay in the form so their values are still submitted.
        <section key={g.table} className={`rounded-2xl border border-white/10 p-5 sm:p-7 ${g.keys.length ? "" : "hidden"}`}>
          <h2 className="text-[17px] font-medium tracking-[-0.01em]">{g.title}</h2>
          <p className="mt-1 text-[13px] text-white/45">{g.note}</p>
          <div className="mt-5 divide-y divide-white/[0.06]">
            {Object.entries(g.rates).map(([k, m]) => {
              const id = `${g.table}.${k}`;
              const pct = m.unit === "pct";
              const def = defaults[g.table]?.[k] ?? 0;
              const cur = overrides[id];
              const shown = g.keys.some(([kk]) => kk === k);
              return (
                <div key={id} className={`grid grid-cols-[1fr_auto] items-center gap-4 py-3 sm:grid-cols-[1fr_140px_150px] ${shown ? "" : "hidden"}`}>
                  <label htmlFor={id} className="min-w-0 text-[14px]">
                    {m.label}
                    {cur !== undefined && <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-black">yours</span>}
                  </label>
                  <p className="hidden text-right font-mono text-[11.5px] text-white/35 sm:block">
                    default {pct ? "" : "$"}
                    {show(def, pct)}
                    {pct ? "%" : ""}
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      id={id}
                      name={id}
                      inputMode="decimal"
                      defaultValue={cur !== undefined ? show(cur, pct) : ""}
                      placeholder={show(def, pct)}
                      disabled={!canEdit}
                      className="h-10 w-24 rounded-lg border border-white/15 bg-black px-3 text-right text-[14px] tabular-nums outline-none placeholder:text-white/30 focus:border-white/60 disabled:opacity-60"
                    />
                    <span className="w-14 text-[11.5px] text-white/40">{UNIT_LABEL[m.unit]}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <section className="rounded-2xl border border-white/10 p-5 sm:p-7">
        <h2 className="text-[17px] font-medium">Where these numbers came from</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-[200px_1fr]">
          <label className="text-[13px] text-white/60">
            Reviewed on
            <input type="date" name="reviewed_on" defaultValue={reviewedOn} disabled={!canEdit} className="mt-2 h-10 w-full rounded-lg border border-white/15 bg-black px-3 text-[14px] [color-scheme:dark]" />
          </label>
          <label className="text-[13px] text-white/60">
            Source note
            <textarea
              name="note"
              defaultValue={note}
              disabled={!canEdit}
              rows={2}
              maxLength={500}
              placeholder="e.g. Tile labor from ABC Builders' quote, Oct 2026; vanities from supplier price list."
              className="mt-2 w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-[14px]"
            />
          </label>
        </div>
      </section>

      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice>Saved. {state.saved ? `${state.saved} of your own rates are in use.` : "All rates are back to the built-in defaults."} New studio estimates use them right away.</Notice>}
      {canEdit ? (
        <div className="sticky bottom-4 flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending && <Spinner />}
            Save rate card
          </Button>
        </div>
      ) : (
        <p className="text-[13px] text-white/45">Only the owner or an admin can change rates.</p>
      )}
      <p className="text-[12px] text-white/35">Leave a field blank to use the default. Saved estimates keep the prices they were made with; re-save a design to re-price it.</p>
    </form>
  );
}
