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

/** Corner registration marks, like a print or drawing sheet. */
export function CropMarks() {
  const c = "pointer-events-none absolute h-5 w-5 border-white/70";
  return (
    <>
      <span aria-hidden className={`${c} -left-3 -top-3 border-l border-t`} />
      <span aria-hidden className={`${c} -right-3 -top-3 border-r border-t`} />
      <span aria-hidden className={`${c} -bottom-3 -left-3 border-b border-l`} />
      <span aria-hidden className={`${c} -bottom-3 -right-3 border-b border-r`} />
    </>
  );
}

const STEPS = ["We design it", "You see it", "We build it"];

export function Hero() {
  const scene = useMemo(() => starterBathroom(), []);
  const [finished, setFinished] = useState(true);
  const ft = (m: number) => {
    const inches = Math.round(m * 39.3701);
    return `${Math.floor(inches / 12)}′ ${inches % 12}″`;
  };

  return (
    <section className="relative pt-28 md:pt-32">
      <div className="mx-auto max-w-[1320px] px-6 md:px-10">
        {/* Title-block strip */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-y border-line py-3 font-mono text-[11px] uppercase tracking-[0.16em] text-white/70">
          <span>{site.name} — Design-build remodeling</span>
          <span className="hidden md:inline">Kitchens · Bathrooms · Basements · Living spaces</span>
          {site.serviceArea && <span>{site.serviceArea}</span>}
        </div>

        <h1 className="display mt-10 text-[clamp(3.1rem,11vw,11rem)] leading-[0.9] md:mt-14">
          See it before
          <br />
          we build it.
        </h1>

        <div className="mt-10 grid gap-8 md:mt-14 md:grid-cols-12 md:items-end">
          <div className="md:col-span-7">
            <ol className="mb-6 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[12px] uppercase tracking-[0.14em] text-white">
              {STEPS.map((s, i) => (
                <li key={s} className="flex items-center gap-2.5">
                  <span className="text-white/50">0{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
            <p className="max-w-2xl text-[18px] leading-relaxed text-white/85 md:text-[20px]">
              We&apos;re the remodeling company that designs your kitchen, bath or basement with you in 3D, then comes in and builds it. One team and one
              contract, from the first measurement to the final walkthrough.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:col-span-5 md:justify-end">
            <BookButton label="Book a free consultation" />
            <CallButton />
          </div>
        </div>

        {/* The drawing */}
        <div className="relative mt-14 md:mt-20">
          <div aria-hidden className="mb-4 hidden items-center gap-3 font-mono text-[10.5px] tracking-[0.14em] text-white/70 md:flex">
            <span className="h-3 w-px bg-white/60" />
            <span className="h-px flex-1 bg-white/40" />
            <span>
              {ft(scene.room.width)} × {ft(scene.room.depth)}
            </span>
            <span className="h-px flex-1 bg-white/40" />
            <span className="h-3 w-px bg-white/60" />
          </div>
          <div className="relative">
            <CropMarks />
            <div className="relative overflow-hidden bg-[#e9e9e7]">
              <div className="relative aspect-[4/3.4] w-full sm:aspect-[16/9] lg:aspect-[16/7.2]">
                <RoomCanvas scene={scene} clay={!finished} allowZoom={false} className="absolute inset-0" camera={[-3.5, 2.2, 3.9]} />
              </div>
              <div className="absolute bottom-0 left-0 flex bg-black text-[12px]">
                {[
                  { k: true, l: "Finished" },
                  { k: false, l: "Layout" },
                ].map((o) => (
                  <button
                    key={o.l}
                    onClick={() => setFinished(o.k)}
                    className={`px-5 py-3 font-mono uppercase tracking-[0.12em] transition-colors ${finished === o.k ? "bg-white text-black" : "text-white/80 hover:text-white"}`}
                  >
                    {o.l}
                  </button>
                ))}
              </div>
              <span className="pointer-events-none absolute right-4 top-4 font-mono text-[10.5px] uppercase tracking-[0.14em] text-black/60">Drag to rotate</span>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">
            <span>Fig. 01 — Sample primary bathroom</span>
            <span>Yours is drawn from your home&apos;s measurements</span>
          </div>
        </div>
      </div>
    </section>
  );
}
