"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { DesignScene, FinishKey, SceneObject, SurfaceMaterialKey } from "@/lib/design/types";
import { FINISH_COLORS } from "@/lib/design/types";
import { estimateFromScene, ftIn, type Category } from "@/lib/estimate/scene";
import { usd } from "@/lib/estimate/model";

const RoomCanvas = dynamic(() => import("@/components/three/RoomCanvas"), { ssr: false });

/* ───────────────────────── options ───────────────────────── */

const SIZES = {
  hall: { l: "Hall bath", w: 2.7, d: 2.1 },
  standard: { l: "Standard", w: 3.2, d: 2.6 },
  primary: { l: "Primary suite", w: 3.8, d: 3.0 },
} as const;
const FLOORS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "porcelain_tile", l: "Porcelain", c: "#d9d6d0" },
  { k: "marble", l: "Marble", c: "#efeeea" },
  { k: "hardwood", l: "White oak", c: "#b48c62" },
  { k: "concrete", l: "Microcement", c: "#9d9b97" },
];
const TILE_SIZES = [
  { m: 0.3, l: "12″" },
  { m: 0.6, l: "24″" },
  { m: 0.9, l: "36″" },
];
const WALLS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "marble", l: "Marble slab", c: "#f2f1ee" },
  { k: "subway_tile", l: "Subway", c: "#f4f4f2" },
  { k: "natural_stone", l: "Stone", c: "#8d877e" },
  { k: "subway_tile", l: "Zellige noir", c: "#262626" },
];
const PAINTS = [
  { l: "Bone", c: "#ecebe7" },
  { l: "Warm white", c: "#f3efe6" },
  { l: "Greige", c: "#cfc8bd" },
  { l: "Sage", c: "#b9c0ad" },
  { l: "Charcoal", c: "#4a4a48" },
];
const FINISHES: { k: FinishKey; l: string }[] = [
  { k: "brushed_gold", l: "Brushed gold" },
  { k: "matte_black", l: "Matte black" },
  { k: "polished_chrome", l: "Chrome" },
  { k: "brushed_nickel", l: "Nickel" },
];
const CABINETS = [
  { l: "Graphite", c: "#2a2a2a" },
  { l: "Chalk", c: "#f1efea" },
  { l: "Walnut", c: "#6b5a45" },
  { l: "Forest", c: "#3b4a42" },
];

type Vanity = "single_floating" | "double_floating" | "double_floor";
type Bath = "freestanding" | "builtin" | "none";
type Shower = "standard" | "large" | "none";

interface Config {
  size: keyof typeof SIZES;
  vanity: Vanity;
  bath: Bath;
  shower: Shower;
  floor: number;
  tile: number;
  wall: number;
  paint: number;
  finish: FinishKey;
  cabinet: number;
  pendant: boolean;
  cct: 2700 | 3000 | 4000;
  heated: boolean;
  towel: boolean;
  shelf: boolean;
  plant: boolean;
  removed: string[];
  moves: Record<string, { x: number; z: number; r: number }>;
}

const INITIAL: Config = {
  size: "standard",
  vanity: "double_floating",
  bath: "freestanding",
  shower: "standard",
  floor: 0,
  tile: 1,
  wall: 0,
  paint: 0,
  finish: "brushed_gold",
  cabinet: 0,
  pendant: true,
  cct: 2700,
  heated: false,
  towel: true,
  shelf: false,
  plant: true,
  removed: [],
  moves: {},
};

/** How an object may be dragged: along a wall, or freely on the floor. */
const MOVE_AXIS: Record<string, "x" | "z" | "xz"> = {
  vanity: "x",
  mirror: "x",
  shelf: "x",
  shower: "x",
  toilet: "z",
  towel: "z",
  tub: "xz",
  plant: "xz",
  pendant: "xz",
};

/* ──────────────────── config → design data ──────────────────── */

function footprint(o: SceneObject): [number, number] {
  const turned = Math.abs(Math.sin(o.rotationY)) > 0.5;
  return turned ? [o.size[2], o.size[0]] : [o.size[0], o.size[2]];
}

function clampInRoom(o: SceneObject, x: number, z: number, W: number, D: number): [number, number] {
  const [fw, fd] = footprint(o);
  const hx = Math.max(0, W / 2 - fw / 2);
  const hz = Math.max(0, D / 2 - fd / 2);
  return [Math.min(hx, Math.max(-hx, x)), Math.min(hz, Math.max(-hz, z))];
}

function buildScene(c: Config): DesignScene {
  const { w: W, d: D } = SIZES[c.size];
  const H = 2.5;
  const hw = W / 2;
  const hd = D / 2;
  const finish = c.finish;
  const objs: SceneObject[] = [];
  const base = { rotationY: 0, finish };

  const sw = c.shower === "large" ? 1.5 : 1.2;
  if (c.shower !== "none") {
    objs.push({ ...base, id: "shower", kind: "shower_walkin", label: c.shower === "large" ? "Walk-in shower, 60″" : "Walk-in shower, 48″", position: [hw - sw / 2, 0, -hd + 0.6], size: [sw, 2.1, 1.2], color: "#ffffff" });
  }

  // Vanity runs along the back wall in the space the shower leaves.
  const avail = W - (c.shower !== "none" ? sw + 0.08 : 0) - 0.16;
  const wanted = c.vanity === "single_floating" ? 0.9 : 1.5;
  const vw = Math.max(0.6, Math.min(wanted, avail));
  const vx = -hw + 0.08 + avail / 2;
  const floating = c.vanity !== "double_floor";
  const vh = floating ? 0.5 : 0.86;
  objs.push({
    ...base,
    id: "vanity",
    kind: floating ? "vanity_floating" : "vanity_double",
    label: floating ? (vw >= 1.2 ? "Double floating vanity" : "Single floating vanity") : "Double vanity, floor-standing",
    position: [vx, floating ? 0.32 : 0, -hd + 0.27],
    size: [vw, vh, floating ? 0.5 : 0.55],
    color: CABINETS[c.cabinet].c,
  });
  const mw = Math.min(1.3, vw - 0.2);
  objs.push({ ...base, id: "mirror", kind: "mirror", label: "Backlit mirror", position: [vx, (floating ? 0.82 : 0.86) + 0.26, -hd + 0.02], size: [mw, 0.8, 0.03], color: "#cfd3d6", props: { cct: c.cct } });
  if (c.shelf) objs.push({ ...base, id: "shelf", kind: "shelf", label: "Floating oak shelf", position: [vx, 1.98, -hd + 0.11], size: [Math.min(0.9, vw), 0.04, 0.2], color: "#b48c62" });

  const tubX = -hw + 0.95;
  if (c.bath === "freestanding") {
    objs.push({ ...base, id: "tub", kind: "tub_freestanding", label: "Freestanding soaking tub, 65″", position: [tubX, 0, hd - 0.6], size: [1.65, 0.6, 0.8], color: "#f7f7f5" });
  } else if (c.bath === "builtin") {
    objs.push({ ...base, id: "tub", kind: "tub_builtin", label: "Built-in alcove tub, 60″", position: [-hw + 0.8, 0, hd - 0.42], size: [1.52, 0.55, 0.8], color: "#f7f7f5" });
  }
  objs.push({ ...base, id: "toilet", kind: "toilet", label: "Wall-hung toilet", position: [hw - 0.35, 0, hd - 0.7], rotationY: -Math.PI / 2, size: [0.38, 0.76, 0.66], color: "#f7f7f5" });
  if (c.towel) objs.push({ ...base, id: "towel", kind: "towel_rack", label: "Heated towel warmer", position: [hw - 0.04, 0.55, hd - 0.26], rotationY: -Math.PI / 2, size: [0.5, 0.75, 0.08], color: "#e9e4da" });
  if (c.pendant) objs.push({ ...base, id: "pendant", kind: "pendant", label: "Globe pendant", position: c.bath === "none" ? [-0.2, 1.75, 0.3] : [tubX, 1.75, hd - 0.6], size: [0.3, 0.3, 0.3], color: "#f5f1e8", props: { cct: c.cct } });
  if (c.plant) objs.push({ ...base, id: "plant", kind: "plant", label: "Potted plant", position: [Math.min(hw - 1, 0.6), 0, hd - 0.3], size: [0.35, 0.9, 0.35], color: "#3d4a3a", finish: "matte_black" });

  // Apply user moves (clamped), keeping mirror and shelf aligned over the vanity.
  const out = objs
    .filter((o) => !c.removed.includes(o.id))
    .map((o) => {
      const mv = c.moves[o.id === "mirror" || o.id === "shelf" ? "vanity" : o.id];
      if (!mv) return o;
      const rot = o.id === "mirror" || o.id === "shelf" ? o.rotationY : o.rotationY + mv.r;
      const moved = { ...o, rotationY: rot };
      const [x, z] = clampInRoom(moved, mv.x, mv.z, W, D);
      const axis = MOVE_AXIS[o.id] ?? "xz";
      return { ...moved, position: [axis === "z" ? o.position[0] : x, o.position[1], axis === "x" ? o.position[2] : z] as [number, number, number] };
    });

  const floor = FLOORS[c.floor];
  const wall = WALLS[c.wall];
  return {
    version: 1,
    room: {
      type: "bathroom",
      width: W,
      depth: D,
      height: H,
      floor: { material: floor.k, color: floor.c, tileSize: TILE_SIZES[c.tile].m },
      walls: { material: "paint", color: PAINTS[c.paint].c },
      accentWall: { material: wall.k, color: wall.c },
      heatedFloor: c.heated,
    },
    objects: out,
  };
}

/** Footprint overlaps between floor-standing items (wall-hung items skipped). */
function conflicts(scene: DesignScene): string[] {
  const floorItems = scene.objects.filter((o) => o.position[1] < 0.4 && o.kind !== "plant");
  const out: string[] = [];
  for (let i = 0; i < floorItems.length; i++)
    for (let j = i + 1; j < floorItems.length; j++) {
      const a = floorItems[i];
      const b = floorItems[j];
      const [aw, ad] = footprint(a);
      const [bw, bd] = footprint(b);
      if (Math.abs(a.position[0] - b.position[0]) < (aw + bw) / 2 - 0.01 && Math.abs(a.position[2] - b.position[2]) < (ad + bd) / 2 - 0.01) {
        out.push(`${a.label} overlaps ${b.label}`);
      }
    }
  return out;
}

/* ───────────────────────── hooks ───────────────────────── */

function useHistory<T>(initial: T) {
  const [state, setState] = useState({ past: [] as T[], present: initial, future: [] as T[] });
  const dragBase = useRef<T | null>(null);
  const commit = useCallback((fn: (p: T) => T) => setState((s) => ({ past: [...s.past.slice(-60), s.present], present: fn(s.present), future: [] })), []);
  /** Live update during a drag; the pre-drag state goes to history once, on end. */
  const live = useCallback((fn: (p: T) => T) => {
    setState((s) => {
      if (!dragBase.current) dragBase.current = s.present;
      return { ...s, present: fn(s.present) };
    });
  }, []);
  const endLive = useCallback(() => {
    const b = dragBase.current;
    dragBase.current = null;
    if (b) setState((s) => ({ past: [...s.past.slice(-60), b], present: s.present, future: [] }));
  }, []);
  const undo = useCallback(() => setState((s) => (s.past.length ? { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] } : s)), []);
  const redo = useCallback(() => setState((s) => (s.future.length ? { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) } : s)), []);
  return { value: state.present, commit, live, endLive, undo, redo, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}

function useTween(target: number, ms = 600) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      const n = a + (target - a) * e;
      from.current = n;
      setV(n);
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/* ───────────────────────── component ───────────────────────── */

type Tab = "layout" | "finishes" | "light" | "cost";

export function StudioDemo() {
  const h = useHistory<Config>(INITIAL);
  const c = h.value;
  const scene = useMemo(() => buildScene(c), [c]);
  const est = useMemo(() => estimateFromScene(scene, { wetWallName: WALLS[c.wall].l }), [scene, c.wall]);
  const issues = useMemo(() => conflicts(scene), [scene]);
  const [selected, setSelected] = useState<string | null>("vanity");
  const [hovered, setHovered] = useState<string | null>(null);
  const [clay, setClay] = useState(false);
  const [tab, setTab] = useState<Tab>("layout");
  const sel = scene.objects.find((o) => o.id === selected) ?? null;
  const set = <K extends keyof Config>(k: K, v: Config[K]) => h.commit((p) => ({ ...p, [k]: v }));

  const moveKey = (id: string) => (id === "mirror" || id === "shelf" ? "vanity" : id);
  const curMove = (id: string) => {
    const o = scene.objects.find((x) => x.id === moveKey(id));
    const prev = c.moves[moveKey(id)];
    return { x: o?.position[0] ?? 0, z: o?.position[2] ?? 0, r: prev?.r ?? 0 };
  };
  const onMove = useCallback(
    (id: string, x: number, z: number) => {
      const k = id === "mirror" || id === "shelf" ? "vanity" : id;
      h.live((p) => ({ ...p, moves: { ...p.moves, [k]: { x, z, r: p.moves[k]?.r ?? 0 } } }));
    },
    [h]
  );
  const nudge = (dx: number, dz: number) => {
    if (!sel) return;
    const k = moveKey(sel.id);
    const m = curMove(sel.id);
    h.commit((p) => ({ ...p, moves: { ...p.moves, [k]: { ...m, x: m.x + dx, z: m.z + dz } } }));
  };
  const rotate = () => {
    if (!sel || MOVE_AXIS[sel.id] !== "xz" || sel.id === "pendant") return;
    const m = curMove(sel.id);
    h.commit((p) => ({ ...p, moves: { ...p.moves, [sel.id]: { ...m, r: m.r + Math.PI / 2 } } }));
  };
  const remove = () => {
    if (!sel) return;
    const id = sel.id;
    h.commit((p) => {
      if (id === "shower") return { ...p, shower: "none" };
      if (id === "tub") return { ...p, bath: "none" };
      if (id === "pendant") return { ...p, pendant: false };
      if (id === "towel") return { ...p, towel: false };
      if (id === "shelf") return { ...p, shelf: false };
      if (id === "plant") return { ...p, plant: false };
      return { ...p, removed: [...p.removed, id] };
    });
    setSelected(null);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      const el = document.activeElement;
      if (el && ["INPUT", "TEXTAREA"].includes(el.tagName)) return;
      const box = document.getElementById("studio");
      if (!box) return;
      const r = box.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return; // only while the studio is on screen
      e.preventDefault();
      if (e.shiftKey) h.redo();
      else h.undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [h]);

  const total = useTween(est.total);
  const low = useTween(est.low);
  const high = useTween(est.high);
  const { width: W, depth: D, height: H } = scene.room;
  const removable = sel && !["vanity", "mirror"].includes(sel.id);
  const canRotate = sel && MOVE_AXIS[sel.id] === "xz" && sel.id !== "pendant";
  const axis = sel ? MOVE_AXIS[sel.id] : undefined;

  // Load the 3D scene only as the demo approaches, so the first screen and
  // the early scroll stay light.
  const viewport = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = viewport.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return (
    <div className="grid grid-cols-12 gap-3 md:gap-4">
      {/* ── viewport ── */}
      <div ref={viewport} className="relative col-span-12 aspect-[4/5] overflow-hidden rounded-[24px] bg-ink-3 sm:aspect-[4/3] lg:col-span-8 lg:aspect-auto lg:h-[560px]">
        {near && <RoomCanvas
          dpr={[1, 1.5]}
          scene={scene}
          clay={clay}
          selectedId={selected}
          hoveredId={hovered}
          onSelect={setSelected}
          onHover={setHovered}
          onMove={onMove}
          onMoveEnd={h.endLive}
          allowZoom={false}
          className="absolute inset-0"
          camera={[-4.1, 3.0, 4.9]}
        />}

        {/* top bar */}
        <div className="absolute inset-x-4 top-4 flex items-start justify-between gap-3 md:inset-x-6 md:top-6">
          <div className="flex gap-1.5">
            <ToolBtn onClick={h.undo} disabled={!h.canUndo} label="Undo">
              <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
            </ToolBtn>
            <ToolBtn onClick={h.redo} disabled={!h.canRedo} label="Redo">
              <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
            </ToolBtn>
            <ToolBtn
              onClick={() => {
                h.commit(() => INITIAL);
                setSelected("vanity");
              }}
              label="Reset design"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" />
            </ToolBtn>
          </div>
          <div className="flex rounded-full border border-white/10 bg-black/50 p-1 font-mono text-[10px] uppercase tracking-[0.12em] backdrop-blur md:text-[11px]">
            {[
              ["Finished", false],
              ["Massing", true],
            ].map(([l, v]) => (
              <button key={String(l)} onClick={() => setClay(v as boolean)} className={`rounded-full px-3 py-1.5 transition-colors ${clay === v ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>
                {l as string}
              </button>
            ))}
          </div>
        </div>

        {/* dimensions */}
        <div className="pointer-events-none absolute left-4 top-[64px] hidden rounded-xl md:block border border-white/10 bg-black/55 px-3 py-2 font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-white/75 backdrop-blur md:left-6 md:top-[72px] md:text-[11px]">
          <div>
            {ftIn(W)} × {ftIn(D)} · ceiling {ftIn(H)}
          </div>
          <div className="text-white/45">{Math.round(est.takeoff.floorSqft)} sq ft floor</div>
        </div>

        {/* selection hud */}
        <div className="absolute inset-x-4 bottom-4 md:inset-x-6 md:bottom-6">
          {issues.length > 0 && (
            <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-amber-200 backdrop-blur md:text-[11px]">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
              {issues[0]}
            </div>
          )}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/55 px-4 py-3 backdrop-blur-md">
            {sel ? (
              <>
                <div className="min-w-0">
                  <p className="truncate text-[14px] tracking-tight md:text-[15px]">{sel.label}</p>
                  <p className="truncate font-mono text-[10px] text-white/45 md:text-[11px]">
                    {ftIn(sel.size[0])} W · {ftIn(sel.size[2])} D · {ftIn(sel.size[1])} H
                    {axis && <span className="ml-2 hidden text-white/30 sm:inline">drag {axis === "x" ? "along wall" : axis === "z" ? "along wall" : "anywhere"}</span>}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {axis !== "z" && (
                    <>
                      <ToolBtn small onClick={() => nudge(-0.05, 0)} label="Move left 2 in">
                        <path d="M15 6l-6 6 6 6" />
                      </ToolBtn>
                      <ToolBtn small onClick={() => nudge(0.05, 0)} label="Move right 2 in">
                        <path d="M9 6l6 6-6 6" />
                      </ToolBtn>
                    </>
                  )}
                  {axis !== "x" && (
                    <>
                      <ToolBtn small onClick={() => nudge(0, -0.05)} label="Move back 2 in">
                        <path d="M6 15l6-6 6 6" />
                      </ToolBtn>
                      <ToolBtn small onClick={() => nudge(0, 0.05)} label="Move forward 2 in">
                        <path d="M6 9l6 6 6-6" />
                      </ToolBtn>
                    </>
                  )}
                  {canRotate && (
                    <ToolBtn small onClick={rotate} label="Rotate 90°">
                      <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
                    </ToolBtn>
                  )}
                  {removable && (
                    <ToolBtn small onClick={remove} label="Remove">
                      <path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </ToolBtn>
                  )}
                </div>
              </>
            ) : (
              <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/55 md:text-[11px]">Click an object to select · drag to move · orbit to look around</p>
            )}
          </div>
        </div>
      </div>

      {/* ── side panel ── */}
      <aside className="col-span-12 flex max-h-[none] flex-col overflow-hidden rounded-[24px] border border-line bg-ink-2 lg:col-span-4 lg:max-h-[560px]">
        <div className="border-b border-line p-6 md:p-7">
          <div className="flex items-baseline justify-between">
            <span className="eyebrow">Preliminary estimate</span>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">live</span>
          </div>
          <p className="mt-3 text-[40px] leading-none tracking-[-0.03em] tabular-nums md:text-[46px]">{usd(Math.round(total / 10) * 10)}</p>
          <p className="mt-2 font-mono text-[11px] text-white/45 tabular-nums">
            range {usd(Math.round(low / 100) * 100)} – {usd(Math.round(high / 100) * 100)}
          </p>
          <CategoryBar by={est.byCategory} />
        </div>

        <nav className="grid grid-cols-4 border-b border-line font-mono text-[10px] uppercase tracking-[0.12em] md:text-[11px]">
          {(["layout", "finishes", "light", "cost"] as Tab[]).map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`relative py-3.5 transition-colors ${tab === t ? "text-white" : "text-white/40 hover:text-white/70"}`}>
              {t === "cost" ? "Takeoff" : t}
              {tab === t && <span className="absolute inset-x-4 bottom-0 h-px bg-white" />}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto px-6 pb-6 md:px-7">
          {tab === "layout" && (
            <>
              <Group label="Room size">
                {(Object.keys(SIZES) as (keyof typeof SIZES)[]).map((k) => (
                  <Chip key={k} active={c.size === k} onClick={() => h.commit((p) => ({ ...p, size: k, moves: {} }))} sub={`${ftIn(SIZES[k].w)} × ${ftIn(SIZES[k].d)}`}>
                    {SIZES[k].l}
                  </Chip>
                ))}
              </Group>
              <Group label="Vanity">
                {(
                  [
                    ["single_floating", "Single floating"],
                    ["double_floating", "Double floating"],
                    ["double_floor", "Double, floor"],
                  ] as [Vanity, string][]
                ).map(([k, l]) => (
                  <Chip key={k} active={c.vanity === k} onClick={() => set("vanity", k)}>
                    {l}
                  </Chip>
                ))}
              </Group>
              <Group label="Bath">
                {(
                  [
                    ["freestanding", "Freestanding"],
                    ["builtin", "Built-in"],
                    ["none", "None"],
                  ] as [Bath, string][]
                ).map(([k, l]) => (
                  <Chip key={k} active={c.bath === k} onClick={() => set("bath", k)}>
                    {l}
                  </Chip>
                ))}
              </Group>
              <Group label="Shower">
                {(
                  [
                    ["standard", "48″ walk-in"],
                    ["large", "60″ walk-in"],
                    ["none", "None"],
                  ] as [Shower, string][]
                ).map(([k, l]) => (
                  <Chip key={k} active={c.shower === k} onClick={() => set("shower", k)}>
                    {l}
                  </Chip>
                ))}
              </Group>
              <Group label="Accessories">
                <Chip active={c.towel} onClick={() => set("towel", !c.towel)}>
                  Towel warmer
                </Chip>
                <Chip active={c.shelf} onClick={() => set("shelf", !c.shelf)}>
                  Floating shelf
                </Chip>
                <Chip active={c.plant} onClick={() => set("plant", !c.plant)}>
                  Plant
                </Chip>
              </Group>
              {c.removed.length > 0 && (
                <button onClick={() => set("removed", [])} className="mt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-white/50 underline-offset-4 hover:text-white hover:underline">
                  Restore removed items ({c.removed.length})
                </button>
              )}
            </>
          )}

          {tab === "finishes" && (
            <>
              <Group label="Fixture finish" value={FINISHES.find((f) => f.k === c.finish)?.l}>
                {FINISHES.map((f) => (
                  <Swatch key={f.k} color={FINISH_COLORS[f.k]} title={f.l} active={c.finish === f.k} onClick={() => set("finish", f.k)} metallic />
                ))}
              </Group>
              <Group label="Vanity color" value={CABINETS[c.cabinet].l}>
                {CABINETS.map((x, i) => (
                  <Swatch key={x.c} color={x.c} title={x.l} active={c.cabinet === i} onClick={() => set("cabinet", i)} />
                ))}
              </Group>
              <Group label="Floor">
                {FLOORS.map((f, i) => (
                  <Chip key={f.l} active={c.floor === i} onClick={() => set("floor", i)}>
                    {f.l}
                  </Chip>
                ))}
              </Group>
              {["porcelain_tile", "marble"].includes(FLOORS[c.floor].k) && (
                <Group label="Floor tile size">
                  {TILE_SIZES.map((t, i) => (
                    <Chip key={t.l} active={c.tile === i} onClick={() => set("tile", i)} sub={i === 0 ? "12 × 12" : i === 1 ? "24 × 24" : "36 × 36"}>
                      {t.l}
                    </Chip>
                  ))}
                </Group>
              )}
              <Group label="Shower wall">
                {WALLS.map((w, i) => (
                  <Chip key={w.l} active={c.wall === i} onClick={() => set("wall", i)}>
                    {w.l}
                  </Chip>
                ))}
              </Group>
              <Group label="Wall paint" value={PAINTS[c.paint].l}>
                {PAINTS.map((x, i) => (
                  <Swatch key={x.c} color={x.c} title={x.l} active={c.paint === i} onClick={() => set("paint", i)} />
                ))}
              </Group>
            </>
          )}

          {tab === "light" && (
            <>
              <Group label="Pendant">
                <Chip active={c.pendant} onClick={() => set("pendant", true)}>
                  On
                </Chip>
                <Chip active={!c.pendant} onClick={() => set("pendant", false)}>
                  None
                </Chip>
              </Group>
              <Group label="Color temperature">
                {([2700, 3000, 4000] as const).map((k) => (
                  <Chip key={k} active={c.cct === k} onClick={() => set("cct", k)} sub={k === 2700 ? "warm" : k === 3000 ? "soft" : "neutral"}>
                    {k}K
                  </Chip>
                ))}
              </Group>
              <Group label="Radiant floor heat">
                <Chip active={c.heated} onClick={() => set("heated", true)} sub={`${Math.round(est.takeoff.floorSqft)} sq ft`}>
                  Add
                </Chip>
                <Chip active={!c.heated} onClick={() => set("heated", false)}>
                  None
                </Chip>
              </Group>
              <p className="mt-4 text-[13px] leading-relaxed text-white/45">Lighting points feed the electrical line. Radiant heat is priced by heated floor area.</p>
            </>
          )}

          {tab === "cost" && (
            <>
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line mt-5">
                <Stat k="Floor" v={`${Math.round(est.takeoff.floorSqft)} sq ft`} />
                <Stat k="Wet-wall tile" v={`${Math.round(est.takeoff.wetWallTileSqft)} sq ft`} />
                <Stat k="Floor tiles" v={est.takeoff.floorTiles ? `${est.takeoff.floorTiles} pcs · ${est.takeoff.floorBoxes} bx` : "n/a"} />
                <Stat k="Paint" v={`${Math.round(est.takeoff.paintSqft)} sq ft`} />
                <Stat k="Baseboard" v={`${Math.round(est.takeoff.baseboardLf)} lf`} />
                <Stat k="Priced items" v={`${est.takeoff.fixtures}`} />
              </div>
              {(["Surfaces", "Fixtures", "Labor & trades"] as Category[]).map((cat) => (
                <div key={cat} className="mt-6">
                  <div className="flex items-baseline justify-between border-b border-line pb-2">
                    <span className="eyebrow">{cat}</span>
                    <span className="font-mono text-[11px] tabular-nums text-white/60">{usd(est.byCategory[cat])}</span>
                  </div>
                  {est.lines
                    .filter((l) => l.category === cat)
                    .map((l) => (
                      <div key={l.id} className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[13px] leading-snug">{l.label}</p>
                          <p className="font-mono text-[10px] leading-snug text-white/35">{l.basis}</p>
                        </div>
                        <span className="shrink-0 font-mono text-[12px] tabular-nums text-white/80">{usd(l.amount)}</span>
                      </div>
                    ))}
                </div>
              ))}
              <div className="mt-4 flex justify-between font-mono text-[12px] tabular-nums text-white/60">
                <span>Contingency 12%</span>
                <span>{usd(est.contingency)}</span>
              </div>
              <div className="mt-2 flex justify-between font-mono text-[13px] tabular-nums">
                <span>Total</span>
                <span>{usd(est.total)}</span>
              </div>
            </>
          )}
        </div>

        <p className="border-t border-line px-6 py-4 text-[11.5px] leading-relaxed text-white/40 md:px-7">
          Quantities come from the 3D design. Prices are planning allowances, not quotes. Your contractor confirms the final number.
        </p>
      </aside>
    </div>
  );
}

/* ───────────────────────── bits ───────────────────────── */

function CategoryBar({ by }: { by: Record<Category, number> }) {
  const sum = Object.values(by).reduce((a, b) => a + b, 0) || 1;
  const shades: Record<Category, string> = { Surfaces: "bg-white", Fixtures: "bg-white/55", "Labor & trades": "bg-white/25" };
  return (
    <div className="mt-5">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/5">
        {(Object.keys(by) as Category[]).map((k) => (
          <div key={k} className={`${shades[k]} transition-[width] duration-700 ease-out`} style={{ width: `${(by[k] / sum) * 100}%` }} />
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] text-white/45">
        {(Object.keys(by) as Category[]).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${shades[k]}`} />
            {k} {Math.round((by[k] / sum) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className="bg-ink-2 px-3.5 py-3">
      <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/35">{k}</p>
      <p className="mt-1 text-[14px] tabular-nums tracking-tight">{v}</p>
    </div>
  );
}

function ToolBtn({ onClick, disabled, label, children, small }: { onClick: () => void; disabled?: boolean; label: string; children: React.ReactNode; small?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`grid place-items-center rounded-full border border-white/10 bg-black/50 text-white/80 backdrop-blur transition hover:border-white/40 hover:text-white disabled:opacity-30 disabled:hover:border-white/10 ${small ? "h-8 w-8" : "h-9 w-9"}`}
    >
      <svg viewBox="0 0 24 24" width={small ? 14 : 15} height={small ? 14 : 15} fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  );
}

function Group({ label, value, children }: { label: string; value?: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-line py-5 last:border-b-0">
      <div className="mb-3.5 flex items-baseline justify-between">
        <p className="eyebrow">{label}</p>
        {value && <span className="font-mono text-[11px] text-white/45">{value}</span>}
      </div>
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

function Chip({ active, onClick, children, sub }: { active: boolean; onClick: () => void; children: React.ReactNode; sub?: string }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-4 py-2 text-[13px] transition-colors duration-300 ${active ? "border-white bg-white text-black" : "border-line-strong text-white/75 hover:border-white/60"}`}
    >
      {children}
      {sub && <span className={`ml-2 font-mono text-[10px] ${active ? "text-black/50" : "text-white/35"}`}>{sub}</span>}
    </button>
  );
}
