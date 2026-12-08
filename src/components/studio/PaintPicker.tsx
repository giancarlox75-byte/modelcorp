"use client";

import { useMemo, useState } from "react";
import type { SurfaceSpec } from "@/lib/design/types";
import { paintTitle } from "@/lib/design/paints";
import { PAINTS } from "./options";
import { Swatch } from "./controls";

export interface StudioPaint {
  id: string;
  brand: string;
  code: string | null;
  name: string;
  hex: string;
}

/** Name of the wall paint as the customer should see it. */
export function wallPaintName(walls: SurfaceSpec) {
  if (walls.paint) return paintTitle(walls.paint);
  return PAINTS.find((p) => p.c.toLowerCase() === walls.color.toLowerCase())?.l;
}

/** Generic palette plus the owner's brand colors, searchable by code, name or brand. */
export function PaintPicker({ walls, paints, onPick, compact }: { walls: SurfaceSpec; paints: StudioPaint[]; onPick: (s: SurfaceSpec) => void; compact?: boolean }) {
  const [q, setQ] = useState("");
  const brands = useMemo(() => [...new Set(paints.map((p) => p.brand))], [paints]);
  const [brand, setBrand] = useState<string>("all");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return paints.filter((p) => (brand === "all" || p.brand === brand) && (!s || paintTitle(p).toLowerCase().includes(s) || p.hex.toLowerCase().includes(s)));
  }, [paints, q, brand]);
  const isActive = (p: StudioPaint) => walls.paint?.code === p.code && walls.paint?.brand === p.brand && walls.color.toLowerCase() === p.hex.toLowerCase();

  return (
    <div className="w-full">
      <div className="flex flex-wrap gap-2">
        {PAINTS.map((p) => (
          <Swatch key={p.c} color={p.c} title={p.l} active={!walls.paint && walls.color === p.c} onClick={() => onPick({ material: "paint", color: p.c, paint: null })} />
        ))}
      </div>
      {paints.length > 0 && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search paint: code or name"
              className="h-9 min-w-0 flex-1 rounded-full border border-white/15 bg-black px-3.5 text-[13px] outline-none focus:border-white/50"
            />
            {brands.length > 1 && (
              <select value={brand} onChange={(e) => setBrand(e.target.value)} className="h-9 rounded-full border border-white/15 bg-black px-3 text-[13px]">
                <option value="all">All brands</option>
                {brands.map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            )}
          </div>
          <ul className={`mt-3 grid gap-1.5 overflow-y-auto pr-1 ${compact ? "max-h-40 grid-cols-2" : "max-h-64 grid-cols-1"}`}>
            {list.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onPick({ material: "paint", color: p.hex, paint: { brand: p.brand, code: p.code, name: p.name } })}
                  aria-pressed={isActive(p)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] ${isActive(p) ? "bg-white/[0.12]" : "hover:bg-white/[0.06]"}`}
                >
                  <span className="h-6 w-6 shrink-0 rounded-md" style={{ background: p.hex, boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.14)" }} />
                  <span className="min-w-0">
                    <span className="block truncate">{p.name}</span>
                    <span className="block truncate text-[11px] text-white/40">{[p.brand, p.code].filter(Boolean).join(" ")}</span>
                  </span>
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-2 py-1.5 text-[12.5px] text-white/40">No match.</li>}
          </ul>
          <p className="mt-2 text-[11px] text-white/35">On-screen color is approximate. Confirm with a physical sample.</p>
        </div>
      )}
    </div>
  );
}
