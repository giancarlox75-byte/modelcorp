"use client";

import dynamic from "next/dynamic";
import { BookButton, CallButton } from "@/components/site/Cta";
import { site } from "@/lib/site";
import { useMemo, useState } from "react";
import { starterBathroom } from "@/lib/design/presets";

const RoomCanvas = dynamic(() => import("@/components/three/RoomCanvas"), {
  ssr: false,
  loading: () => (
    <div className="absolute inset-0 grid place-items-center">
      <span className="eyebrow">Loading studio engine…</span>
    </div>
  ),
});

export function Hero() {
  const scene = useMemo(() => starterBathroom(), []);
  const [finished, setFinished] = useState(false);

  return (
    <section className="relative pt-40 md:pt-48">
      <div className="mx-auto max-w-[1520px] px-6 md:px-12">
        <div className="grid grid-cols-12 gap-x-6">
          <p className="eyebrow col-span-12 mb-10 md:col-span-3 md:mb-0 md:pt-6">
            Design-build remodeling
            <br />
            <span className="text-mute-2">{site.serviceArea ?? "Kitchens · Baths · Basements"}</span>
          </p>
          <h1 className="display col-span-12 text-[clamp(3.4rem,9.6vw,10.5rem)] md:col-span-9">
            See it
            <br />
            <span className="text-mute">before we</span>
            <br />
            build it.
          </h1>
        </div>

        <div className="mt-20 grid grid-cols-12 gap-x-6 gap-y-10 md:mt-28">
          <p className="col-span-12 max-w-md text-lg leading-relaxed text-white/70 md:col-span-5 md:col-start-4">
            Kitchens, bathrooms, basements and living spaces. A designer comes to your home, designs your new room with
            you in true 3D, and gives you a written price before anything is built.
          </p>
          <div className="col-span-12 flex flex-wrap items-start gap-3 md:col-span-4 md:justify-end">
            <BookButton label="Book a free consultation" />
            <CallButton />
          </div>
        </div>
      </div>

      {/* Live 3D panel */}
      <div className="mx-auto mt-24 max-w-[1520px] px-3 md:mt-32 md:px-12">
        <div className="relative aspect-[4/5] overflow-hidden rounded-[28px] bg-[#e9e9e7] sm:aspect-[16/10] md:aspect-[16/8]">
          <RoomCanvas scene={scene} clay={!finished} allowZoom={false} className="absolute inset-0" camera={[-3.3, 2.35, 3.9]} />

          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-5 font-mono text-[10px] uppercase tracking-[0.14em] text-black/55 md:p-8 md:text-[11px]">
            <span>
              Live 3D design · Bathroom
              <br />
              {scene.room.width.toFixed(1)} × {scene.room.depth.toFixed(1)} × {scene.room.height.toFixed(1)} m
            </span>
            <span className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-black/70" /> Live render
            </span>
          </div>

          <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-4 p-5 md:p-8">
            <div className="flex rounded-full bg-black/85 p-1 text-[13px] backdrop-blur">
              {[
                { k: false, l: "Massing" },
                { k: true, l: "Finished" },
              ].map((o) => (
                <button
                  key={o.l}
                  onClick={() => setFinished(o.k)}
                  className={`rounded-full px-5 py-2 transition-colors duration-300 ${finished === o.k ? "bg-white text-black" : "text-white/70 hover:text-white"}`}
                >
                  {o.l}
                </button>
              ))}
            </div>
            <span className="pointer-events-none font-mono text-[10px] uppercase tracking-[0.14em] text-black/55 md:text-[11px]">
              Drag to orbit
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
