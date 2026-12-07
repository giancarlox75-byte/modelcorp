"use client";

import { useState, useTransition } from "react";
import { saveMeasurement } from "@/app/app/projects/actions";
import { MEASUREMENT_LABEL, SOURCE_LABEL, feetInches, type MeasurementRow } from "@/lib/projects/types";

const PRIORITY: Record<MeasurementRow["source"], number> = { verified: 3, manual: 2, ai_estimate: 1 };

/** Shows the best-sourced value for each dimension, tagged with where it came from. */
export function MeasurementsCard({ projectId, rows }: { projectId: string; rows: MeasurementRow[] }) {
  const best = new Map<string, MeasurementRow>();
  for (const r of rows) {
    const cur = best.get(r.label);
    if (!cur || PRIORITY[r.source] > PRIORITY[cur.source]) best.set(r.label, r);
  }
  const [editing, setEditing] = useState<string | null>(null);
  const [ft, setFt] = useState("");
  const [inch, setInch] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="rounded-[20px] border border-line p-6">
      <p className="eyebrow mb-5">Measurements</p>
      <ul className="space-y-4">
        {Object.entries(MEASUREMENT_LABEL).map(([key, label]) => {
          const m = best.get(key);
          return (
            <li key={key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[14px] text-white/60">{label}</span>
                {editing === key ? null : (
                  <button
                    onClick={() => {
                      setEditing(key);
                      setFt("");
                      setInch("");
                      setErr(null);
                    }}
                    className="text-right"
                  >
                    <span className="text-[16px]">{m ? feetInches(Number(m.value_m)) : <span className="text-white/35">Add</span>}</span>
                  </button>
                )}
              </div>
              {m && editing !== key && (
                <p className={`mt-1 text-right font-mono text-[10px] uppercase tracking-[0.1em] ${m.source === "ai_estimate" ? "text-amber-200/70" : m.source === "verified" ? "text-white" : "text-white/40"}`}>
                  {SOURCE_LABEL[m.source]}
                  {m.source === "ai_estimate" && m.confidence != null ? ` · ${Math.round(Number(m.confidence) * 100)}%` : ""}
                </p>
              )}
              {editing === key && (
                <form
                  className="mt-3 flex items-center gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    start(async () => {
                      const res = await saveMeasurement(projectId, key, Number(ft || 0), Number(inch || 0));
                      if ("error" in res && res.error) setErr(res.error);
                      else setEditing(null);
                    });
                  }}
                >
                  <input autoFocus value={ft} onChange={(e) => setFt(e.target.value)} inputMode="numeric" placeholder="ft" className="w-16 rounded-lg border border-line-strong bg-transparent px-3 py-2 text-[14px] outline-none focus:border-white" />
                  <input value={inch} onChange={(e) => setInch(e.target.value)} inputMode="decimal" placeholder="in" className="w-16 rounded-lg border border-line-strong bg-transparent px-3 py-2 text-[14px] outline-none focus:border-white" />
                  <button disabled={pending} className="rounded-lg bg-white px-3 py-2 text-[13px] text-black disabled:opacity-50">
                    Save
                  </button>
                  <button type="button" onClick={() => setEditing(null)} className="text-[13px] text-white/45">
                    Cancel
                  </button>
                </form>
              )}
              {editing === key && err && <p className="mt-2 text-[12px] text-red-300">{err}</p>}
            </li>
          );
        })}
      </ul>
      <p className="mt-6 border-t border-line pt-4 text-[12px] leading-relaxed text-white/35">
        Values entered by hand override AI estimates. A contractor marks them verified on site.
      </p>
    </div>
  );
}
