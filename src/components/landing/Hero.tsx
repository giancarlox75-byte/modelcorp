"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { BookButton, CallButton } from "@/components/site/Cta";
import { site } from "@/lib/site";
import { starterBathroom } from "@/lib/design/presets";

const RoomCanvas = dynamic(() => import("@/components/three/RoomCanvas"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center">
      <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/40">Loading 3D view…</span>
    </div>
  ),
});

const POINTS = ["Free in-home design consultation", "Your room designed in 3D from real measurements", "A written price before any work begins", "Built by licensed, insured contractors"];

export function Hero() {
  const scene = useMemo(() => starterBathroom(), []);
  const [finished, setFinished] = useState(true);

  return (
    <section className="relative overflow-hidden pt-28 md:pt-36">
      {/* Faint blueprint grid behind the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35] [mask-image:radial-gradient(ellipse_at_30%_30%,black,transparent_70%)]"
        style={{ backgroundImage: "linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)", backgroundSize: "56px 56px" }}
      />
      <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-6 md:px-10 lg:grid-cols-12 lg:gap-10">
        <div className="lg:col-span-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">
            <span className="h-1.5 w-1.5 rounded-full bg-white" /> Design-build remodeling{site.serviceArea ? ` · ${site.serviceArea}` : ""}
          </p>
          <h1 className="display mt-7 text-[clamp(2.7rem,5.4vw,4.9rem)]">
            See your remodel
            <br />
            <span className="text-mute">before it&apos;s built.</span>
          </h1>
          <p className="mt-7 max-w-xl text-[17px] leading-relaxed text-white/65 md:text-lg">
            Model Corp. designs and builds kitchens, bathrooms, basements and living spaces. We design your new room with you in 3D, put the price in
            writing, then manage the build from the first day to the final walkthrough.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <BookButton label="Book a free consultation" />
            <CallButton />
          </div>
          <ul className="mt-10 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-[14px] text-white/60">
                <span className="mt-[3px] grid h-4 w-4 shrink-0 place-items-center rounded-full border border-white/40 text-[9px] text-white">✓</span>
                {p}
              </li>
            ))}
          </ul>
        </div>

        <div className="lg:col-span-6">
          <div className="relative overflow-hidden rounded-[24px] border border-line-strong bg-[#e9e9e7] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
            <div className="relative aspect-[4/3.2] max-h-[540px] w-full">
              <RoomCanvas scene={scene} clay={!finished} allowZoom={false} className="absolute inset-0" camera={[-3.3, 2.35, 3.9]} />
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 font-mono text-[10px] uppercase tracking-[0.14em] text-black/55 md:p-5">
              <span>
                Sample design · Primary bath
                <br />
                {scene.room.width.toFixed(1)} × {scene.room.depth.toFixed(1)} m
              </span>
              <span>Drag to rotate</span>
            </div>
            <div className="absolute bottom-4 left-4 flex rounded-full bg-black/85 p-1 text-[12.5px] backdrop-blur md:bottom-5 md:left-5">
              {[
                { k: true, l: "Finished" },
                { k: false, l: "Layout" },
              ].map((o) => (
                <button key={o.l} onClick={() => setFinished(o.k)} className={`rounded-full px-4 py-1.5 transition-colors ${finished === o.k ? "bg-white text-black" : "text-white/70 hover:text-white"}`}>
                  {o.l}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-3 text-[12.5px] text-white/40">A sample room. Yours is built from your home&apos;s measurements at the consultation.</p>
        </div>
      </div>
    </section>
  );
}
