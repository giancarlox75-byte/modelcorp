"use client";

import { useMemo, useState } from "react";
import { estimateBathroom, usd, type Tier } from "@/lib/estimate/model";

const TIERS: { k: Tier; l: string }[] = [
  { k: "budget", l: "Budget" },
  { k: "standard", l: "Standard" },
  { k: "premium", l: "Premium" },
];

export function EstimatorDemo() {
  const [sqft, setSqft] = useState(70);
  const [tier, setTier] = useState<Tier>("standard");
  const [flags, setFlags] = useState({ doubleVanity: true, relocatePlumbing: false, heatedFloor: false, fullHeightTile: false });
  const est = useMemo(() => estimateBathroom({ floorSqft: sqft, tier, ...flags }), [sqft, tier, flags]);

  const groups = useMemo(() => {
    const g = new Map<string, number>();
    for (const it of est.items) g.set(it.category, (g.get(it.category) ?? 0) + it.amount);
    return [...g.entries()].sort((a, b) => b[1] - a[1]);
  }, [est]);

  const toggles: { k: keyof typeof flags; l: string }[] = [
    { k: "doubleVanity", l: "Double vanity" },
    { k: "fullHeightTile", l: "Floor-to-ceiling tile" },
    { k: "heatedFloor", l: "Heated floor" },
    { k: "relocatePlumbing", l: "Move plumbing" },
  ];

  return (
    <div className="grid grid-cols-12 gap-x-6 gap-y-14">
      <div className="col-span-12 space-y-12 lg:col-span-5">
        <div>
          <div className="mb-5 flex items-baseline justify-between">
            <span className="eyebrow">Floor area</span>
            <span className="font-mono text-sm">{sqft} sq ft</span>
          </div>
          <input type="range" min={30} max={200} step={5} value={sqft} onChange={(e) => setSqft(+e.target.value)} aria-label="Floor area" />
        </div>
        <div>
          <span className="eyebrow mb-5 block">Finish level</span>
          <div className="grid grid-cols-3 rounded-full border border-line-strong p-1">
            {TIERS.map((t) => (
              <button
                key={t.k}
                onClick={() => setTier(t.k)}
                className={`rounded-full py-3 text-sm transition-colors duration-300 ${tier === t.k ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
              >
                {t.l}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="eyebrow mb-5 block">Scope</span>
          <ul className="divide-y divide-line border-y border-line">
            {toggles.map((t) => (
              <li key={t.k}>
                <button onClick={() => setFlags((f) => ({ ...f, [t.k]: !f[t.k] }))} className="flex w-full items-center justify-between py-4 text-left">
                  <span className="text-[15px] text-white/85">{t.l}</span>
                  <span className={`relative h-6 w-11 rounded-full transition-colors duration-300 ${flags[t.k] ? "bg-white" : "bg-white/15"}`}>
                    <span className={`absolute top-1 h-4 w-4 rounded-full transition-all duration-300 ${flags[t.k] ? "left-6 bg-black" : "left-1 bg-white"}`} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="col-span-12 lg:col-span-6 lg:col-start-7">
        <span className="eyebrow">Preliminary range</span>
        <p className="display mt-6 text-[clamp(2.6rem,6vw,5.5rem)] tabular-nums">
          {usd(est.low)}
          <span className="text-mute"> – </span>
          <br className="sm:hidden" />
          {usd(est.high)}
        </p>
        <div className="mt-12 space-y-4">
          {groups.map(([cat, amt]) => (
            <div key={cat}>
              <div className="mb-2 flex justify-between text-[13px]">
                <span className="capitalize text-white/70">{cat}</span>
                <span className="font-mono tabular-nums text-white/90">{usd(amt)}</span>
              </div>
              <div className="h-px bg-white/10">
                <div className="h-px bg-white transition-all duration-700 ease-[var(--ease-out-expo)]" style={{ width: `${(amt / est.subtotal) * 100}%` }} />
              </div>
            </div>
          ))}
          <div className="flex justify-between pt-2 text-[13px]">
            <span className="text-white/70">Contingency & overhead (12%)</span>
            <span className="font-mono tabular-nums text-white/90">{usd(est.contingency)}</span>
          </div>
        </div>
        <p className="mt-10 border-l border-line-strong pl-4 text-[13px] leading-relaxed text-white/45">
          Illustration using default planning rates, not a quote. Real project estimates use your measured dimensions,
          your selected products and your region&rsquo;s labor rates, and stay preliminary until a contractor verifies
          them on site.
        </p>
      </div>
    </div>
  );
}
