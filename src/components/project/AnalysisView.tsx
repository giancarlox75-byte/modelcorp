"use client";

import type { RoomAnalysis } from "@/lib/ai/schemas";
import { feetInches } from "@/lib/projects/types";

const AFFECT_LABEL: Record<string, string> = { plumbing: "Plumbing", electrical: "Electrical", structural: "Structural — needs a licensed pro", none: "No trade work" };

export function AnalysisView({ a, onUseConcept }: { a: RoomAnalysis; onUseConcept?: (prompt: string) => void }) {
  const d = a.dimensions;
  return (
    <div className="space-y-12">
      <div>
        <div className="flex items-center gap-3">
          <span className="eyebrow">Detected</span>
          <span className="font-mono text-[11px] text-white/45">
            {a.room_type.replace("_", " ")} · {Math.round(a.room_type_confidence * 100)}% confidence
          </span>
        </div>
        <p className="mt-4 text-[17px] leading-relaxed text-white/85">{a.summary}</p>
      </div>

      <div>
        <p className="eyebrow mb-4">What&rsquo;s in the room</p>
        <ul className="divide-y divide-line border-y border-line">
          {a.elements.map((el, i) => (
            <li key={i} className="grid grid-cols-12 gap-3 py-3 text-[14px]">
              <span className="col-span-3 font-mono text-[11px] uppercase tracking-[0.08em] text-white/40">{el.category}</span>
              <span className="col-span-5">{el.name}</span>
              <span className="col-span-3 text-white/55">{el.material ?? "—"}</span>
              <span className="col-span-1 text-right text-[11px] text-white/40">{el.condition !== "unknown" ? el.condition : ""}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div>
          <p className="eyebrow mb-4">Dimension estimate</p>
          {d.confidence > 0 && (d.width_m || d.depth_m || d.ceiling_height_m) ? (
            <div className="rounded-[16px] border border-line p-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  ["W", d.width_m],
                  ["L", d.depth_m],
                  ["H", d.ceiling_height_m],
                ].map(([k, v]) => (
                  <div key={k as string}>
                    <p className="font-mono text-[10px] text-white/40">{k}</p>
                    <p className="mt-1 text-lg">{v ? feetInches(v as number) : "—"}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 border-t border-line pt-4 text-[12px] leading-relaxed text-white/45">
                AI estimate · {Math.round(d.confidence * 100)}% confidence{d.basis ? ` · based on ${d.basis}` : ""}. Verify with a tape measure before ordering materials.
              </p>
            </div>
          ) : (
            <p className="text-[14px] text-white/50">Not enough reference in the photo to estimate dimensions reliably.</p>
          )}
        </div>
        <div>
          <p className="eyebrow mb-4">Please measure</p>
          {a.missing_measurements.length ? (
            <ul className="space-y-2 text-[14px] text-white/75">
              {a.missing_measurements.map((m) => (
                <li key={m} className="flex gap-3">
                  <span className="mt-2.5 h-px w-3 shrink-0 bg-white/40" />
                  {m}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-white/50">Nothing additional requested.</p>
          )}
          {a.constraints.length > 0 && (
            <>
              <p className="eyebrow mb-3 mt-8">Constraints noticed</p>
              <ul className="space-y-2 text-[14px] text-white/60">
                {a.constraints.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>

      <div>
        <p className="eyebrow mb-4">Recommendations</p>
        <div className="grid gap-3 md:grid-cols-2">
          {a.recommendations.map((r, i) => (
            <div key={i} className="rounded-[16px] border border-line p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="text-[16px] tracking-tight">{r.title}</p>
                <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.1em] text-white/40">{r.budget_level}</span>
              </div>
              <p className="mt-3 text-[14px] text-white/70">{r.what}</p>
              <p className="mt-2 text-[13px] text-white/45">{r.why}</p>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {r.affects.map((x) => (
                  <span key={x} className={`rounded-full border px-2.5 py-0.5 text-[11px] ${x === "structural" ? "border-amber-300/40 text-amber-100/80" : "border-line-strong text-white/55"}`}>
                    {AFFECT_LABEL[x]}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {a.design_concepts.length > 0 && (
        <div>
          <p className="eyebrow mb-4">Design directions</p>
          <div className="grid gap-3 md:grid-cols-3">
            {a.design_concepts.map((c, i) => (
              <div key={i} className="flex flex-col rounded-[16px] border border-line p-5">
                <span className="font-mono text-[11px] text-white/40">0{i + 1}</span>
                <p className="mt-3 text-[17px] tracking-tight">{c.name}</p>
                <p className="mt-1 text-[12px] uppercase tracking-[0.08em] text-white/40">{c.style}</p>
                <p className="mt-3 flex-1 text-[13px] leading-relaxed text-white/60">{c.description}</p>
                {onUseConcept && (
                  <button onClick={() => onUseConcept(c.redesign_prompt)} className="mt-5 self-start border-b border-white/30 pb-0.5 text-[13px] hover:border-white">
                    Visualize this →
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
