"use client";

import type { ReactNode } from "react";
import { ftIn } from "@/lib/estimate/scene";

const INCH = 0.0254;

export function Section({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <div className="border-b border-line px-5 py-5 last:border-b-0">
      <div className="mb-3.5 flex items-baseline justify-between gap-3">
        <p className="eyebrow">{label}</p>
        {right && <div className="font-mono text-[10.5px] text-white/45">{right}</div>}
      </div>
      {children}
    </div>
  );
}

/** Length control in feet and inches, stored in meters. Snaps to whole inches. */
export function LengthSlider({
  label,
  value,
  min,
  max,
  onLive,
  onEnd,
  note,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onLive: (v: number) => void;
  onEnd: () => void;
  note?: ReactNode;
}) {
  const snap = (v: number) => Math.min(max, Math.max(min, Math.round(v / INCH) * INCH));
  const nudge = (d: number) => {
    onLive(snap(value + d * INCH));
    onEnd();
  };
  return (
    <div className="py-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12.5px] text-white/60">{label}</span>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => nudge(-1)} aria-label={`${label} minus 1 inch`} className="grid h-6 w-6 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white">
            −
          </button>
          <span className="min-w-[58px] text-center font-mono text-[12px] tabular-nums">{ftIn(value)}</span>
          <button type="button" onClick={() => nudge(1)} aria-label={`${label} plus 1 inch`} className="grid h-6 w-6 place-items-center rounded-full text-white/45 hover:bg-white/10 hover:text-white">
            +
          </button>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={INCH}
        value={value}
        aria-label={label}
        onChange={(e) => onLive(snap(Number(e.target.value)))}
        onPointerUp={onEnd}
        onKeyUp={onEnd}
        onBlur={onEnd}
        className="mt-1.5 w-full"
      />
      {note && <div className="mt-1">{note}</div>}
    </div>
  );
}

export function Swatch({ color, active, onClick, title, metallic }: { color: string; active: boolean; onClick: () => void; title: string; metallic?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={`h-8 w-8 rounded-full ring-offset-2 ring-offset-ink-2 transition-all duration-200 ${active ? "ring-1 ring-white" : "hover:scale-110"}`}
      style={{ background: metallic ? `linear-gradient(135deg, ${color}, #ffffff55 45%, ${color} 60%)` : color, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)" }}
    />
  );
}

export function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-[12.5px] transition-colors disabled:opacity-30 ${active ? "border-white bg-white text-black" : "border-line-strong text-white/70 hover:border-white/60"}`}
    >
      {children}
    </button>
  );
}

export function IconBtn({ label, onClick, disabled, children, active }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; active?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`grid h-9 w-9 place-items-center rounded-full transition-colors disabled:opacity-25 ${active ? "bg-white text-black" : "text-white/70 hover:bg-white/10 hover:text-white"}`}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

export function SourceBadge({ source, edited }: { source: "verified" | "manual" | "ai_estimate" | "default"; edited: boolean }) {
  if (edited) return <span className="font-mono text-[10px] text-amber-200/80">changed in studio · differs from measurement</span>;
  const t = { verified: "verified on site", manual: "from your measurements", ai_estimate: "AI estimate · confirm before ordering", default: "typical size · add measurements" }[source];
  const c = source === "verified" ? "text-emerald-200/80" : source === "manual" ? "text-white/45" : "text-amber-200/80";
  return <span className={`font-mono text-[10px] ${c}`}>{t}</span>;
}
