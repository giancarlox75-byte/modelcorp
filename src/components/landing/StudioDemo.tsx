"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { starterBathroom } from "@/lib/design/presets";
import type { DesignScene, FinishKey, SurfaceMaterialKey } from "@/lib/design/types";
import { FINISH_COLORS } from "@/lib/design/types";

const RoomCanvas = dynamic(() => import("@/components/three/RoomCanvas"), { ssr: false });

const FLOORS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "porcelain_tile", l: "Porcelain", c: "#d9d6d0" },
  { k: "marble", l: "Marble", c: "#efeeea" },
  { k: "hardwood", l: "White oak", c: "#b48c62" },
  { k: "concrete", l: "Microcement", c: "#9d9b97" },
];
const WALLS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "marble", l: "Marble slab", c: "#f2f1ee" },
  { k: "subway_tile", l: "Subway", c: "#f4f4f2" },
  { k: "natural_stone", l: "Stone", c: "#8d877e" },
  { k: "subway_tile", l: "Zellige noir", c: "#262626" },
];
const FINISHES: { k: FinishKey; l: string }[] = [
  { k: "brushed_gold", l: "Brushed gold" },
  { k: "matte_black", l: "Matte black" },
  { k: "polished_chrome", l: "Chrome" },
  { k: "brushed_nickel", l: "Nickel" },
];
const CABINETS = ["#2a2a2a", "#f1efea", "#6b5a45", "#3b4a42"];

export function StudioDemo() {
  const [scene, setScene] = useState<DesignScene>(() => starterBathroom());
  const [selected, setSelected] = useState<string | null>("vanity");
  const [hovered, setHovered] = useState<string | null>(null);
  const [wallIdx, setWallIdx] = useState(0);
  const sel = useMemo(() => scene.objects.find((o) => o.id === selected) ?? null, [scene, selected]);

  const setFloor = (k: SurfaceMaterialKey, c: string) =>
    setScene((s) => ({ ...s, room: { ...s.room, floor: { ...s.room.floor, material: k, color: c } } }));
  const setWall = (i: number) => {
    setWallIdx(i);
    const w = WALLS[i];
    setScene((s) => ({ ...s, room: { ...s.room, accentWall: { material: w.k, color: w.c } } }));
  };
  const setFinish = (f: FinishKey) => setScene((s) => ({ ...s, objects: s.objects.map((o) => ({ ...o, finish: f })) }));
  const setColor = (c: string) =>
    setScene((s) => ({ ...s, objects: s.objects.map((o) => (o.id === selected ? { ...o, color: c } : o)) }));

  const finish = scene.objects[0]?.finish;

  return (
    <div className="grid grid-cols-12 gap-3 md:gap-4">
      <div className="relative col-span-12 aspect-[4/3] overflow-hidden rounded-[24px] bg-ink-3 lg:col-span-8 lg:aspect-auto lg:min-h-[640px]">
        <RoomCanvas
          scene={scene}
          selectedId={selected}
          hoveredId={hovered}
          onSelect={setSelected}
          onHover={setHovered}
          allowZoom={false}
          className="absolute inset-0"
          camera={[-4.1, 3.0, 4.9]}
        />
        <div className="pointer-events-none absolute left-5 top-5 font-mono text-[10px] uppercase tracking-[0.14em] text-white/60 md:left-7 md:top-7 md:text-[11px]">
          Click any object to select it
        </div>
      </div>

      <aside className="col-span-12 flex flex-col rounded-[24px] border border-line bg-ink-2 p-6 md:p-8 lg:col-span-4">
        <div className="flex items-baseline justify-between border-b border-line pb-5">
          <span className="eyebrow">Selection</span>
          <span className="font-mono text-[11px] text-white/40">{sel ? sel.kind.replace(/_/g, " ") : "none"}</span>
        </div>
        <div className="py-6">
          <p className="text-2xl tracking-tight">{sel ? sel.label : "Nothing selected"}</p>
          {sel && (
            <p className="mt-2 font-mono text-[12px] text-white/45">
              {sel.size.map((n) => `${Math.round(n * 1000)}`).join(" × ")} mm
            </p>
          )}
        </div>

        {sel && (
          <Group label="Body color">
            {CABINETS.map((c) => (
              <Swatch key={c} color={c} active={sel.color === c} onClick={() => setColor(c)} />
            ))}
          </Group>
        )}

        <Group label="Fixture finish">
          {FINISHES.map((f) => (
            <Swatch key={f.k} color={FINISH_COLORS[f.k]} title={f.l} active={finish === f.k} onClick={() => setFinish(f.k)} metallic />
          ))}
        </Group>

        <Group label="Floor">
          {FLOORS.map((f) => (
            <Chip key={f.l} active={scene.room.floor.material === f.k} onClick={() => setFloor(f.k, f.c)}>
              {f.l}
            </Chip>
          ))}
        </Group>

        <Group label="Shower wall">
          {WALLS.map((w, i) => (
            <Chip key={w.l} active={wallIdx === i} onClick={() => setWall(i)}>
              {w.l}
            </Chip>
          ))}
        </Group>

        <p className="mt-auto pt-8 text-[13px] leading-relaxed text-white/45">
          This is the real studio engine running in your browser: parametric fixtures, tiling materials and live
          lighting. Every change writes to the design data that drives plans and estimates.
        </p>
      </aside>
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-line py-5">
      <p className="eyebrow mb-4">{label}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Swatch({ color, active, onClick, title, metallic }: { color: string; active: boolean; onClick: () => void; title?: string; metallic?: boolean }) {
  return (
    <button
      onClick={onClick}
      title={title}
      aria-label={title ?? color}
      className={`h-9 w-9 rounded-full ring-offset-2 ring-offset-ink-2 transition-all duration-300 ${active ? "ring-1 ring-white" : "ring-0 hover:scale-110"}`}
      style={{
        background: metallic ? `linear-gradient(135deg, ${color}, #ffffff55 45%, ${color} 60%)` : color,
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.12)",
      }}
    />
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-[13px] transition-colors duration-300 ${active ? "border-white bg-white text-black" : "border-line-strong text-white/75 hover:border-white/60"}`}
    >
      {children}
    </button>
  );
}
