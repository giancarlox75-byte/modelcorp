"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { DesignScene, SceneObject } from "@/lib/design/types";
import { FINISH_COLORS, SIZE_LIMITS } from "@/lib/design/types";
import { fixturesFor, fixtureGroups, MOUNT_RANGE, clampSize, clampToRoom, findOverlaps, footprint, placeFixture, snapToWall, type FixtureTemplate } from "@/lib/design/catalog";
import { estimateFromScene, ftIn, type Category } from "@/lib/estimate/scene";
import { usd } from "@/lib/estimate/model";
import { FloorPlan } from "@/components/plans/FloorPlan";
import { useHistory } from "./useHistory";
import { COUNTERS, FINISHES, FLOORS, HAS_CCT, HAS_COUNTER, HAS_DOOR_STYLE, HAS_FINISH, TILE_SIZES, accentFor, colorsFor } from "./options";
import { AssistantPanel } from "./AssistantPanel";
import { PaintPicker, wallPaintName, type StudioPaint } from "./PaintPicker";
import { Chip, IconBtn, LengthSlider, Section, SourceBadge, Swatch } from "./controls";
import { checkedLabel, dimsLabel, isStale, priceLabel, type StudioProduct } from "@/lib/catalog/types";

/** A catalog product as the studio sees it; archived ones only appear where a saved design still uses them. */
export type StudioCatalogProduct = StudioProduct & { archived?: boolean };

const RoomCanvas = dynamic(() => import("@/components/three/RoomCanvas"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center font-mono text-[11px] uppercase tracking-[0.14em] text-white/35">Loading 3D engine…</div>,
});

export type MeasureSource = "verified" | "manual" | "ai_estimate" | "default";
export interface VersionInfo {
  id: string;
  name: string;
  created_at: string;
  scene: DesignScene;
}
export interface StudioActions {
  saveVersion: (projectId: string, name: string, scene: DesignScene) => Promise<{ ok: true; version: { id: string; name: string; created_at: string } } | { ok: false; error: string }>;
  saveEstimate: (projectId: string, versionId: string) => Promise<{ ok: true; estimate: { id: string; total_cents: number; created_at: string } } | { ok: false; error: string }>;
}
export interface StudioProps {
  project: { id: string; name: string };
  initialScene: DesignScene;
  versions: VersionInfo[];
  initialVersionId: string | null;
  roomSource: Record<"width" | "depth" | "height", { value: number; source: MeasureSource }>;
  lastEstimate: { total_cents: number; created_at: string; version_id: string | null } | null;
  actions: StudioActions;
  backHref: string;
  /** Real products from the catalog that can stand in for fixtures and finishes. */
  products?: StudioCatalogProduct[];
  /** Owner's rate card overrides ("table.key" → number). */
  rates?: Record<string, number> | null;
  /** Owner's brand paint colors (paint_colors). */
  paints?: StudioPaint[];
  /** Whether the AI design assistant is connected on the server. */
  aiEnabled?: boolean;
}

type ViewMode = "3d" | "plan";
type MobileTab = "add" | "edit" | "cost";
const key = (s: DesignScene) => JSON.stringify(s);

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function Studio({ project, initialScene, versions: initialVersions, initialVersionId, roomSource, lastEstimate, actions, backHref, products = [], rates = null, paints = [], aiEnabled = false }: StudioProps) {
  const h = useHistory<DesignScene>(initialScene);
  const scene = h.value;
  const { width: W, depth: D, height: H } = scene.room;

  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [mode, setMode] = useState<ViewMode>("3d");
  const [clay, setClay] = useState(false);
  const [mtab, setMtab] = useState<MobileTab>("edit");
  const [leftTab, setLeftTab] = useState<"add" | "layers">("add");
  const [view, setView] = useState<{ key: number; position: [number, number, number]; target: [number, number, number] } | undefined>();
  const [versions, setVersions] = useState(initialVersions);
  const [versionId, setVersionId] = useState<string | null>(initialVersionId);
  const [savedKey, setSavedKey] = useState<string>(() => (initialVersionId ? key(initialScene) : ""));
  const [saveOpen, setSaveOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [costOpen, setCostOpen] = useState(false);
  const [busy, setBusy] = useState<null | "version" | "estimate">(null);
  const [toast, setToast] = useState<{ t: string; tone?: "error" } | null>(null);
  const [estimate, setEstimate] = useState(lastEstimate);
  /** Client-facing mode for in-home consultations: full-screen room, finish swaps, total. */
  const [present, setPresent] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const sel = scene.objects.find((o) => o.id === selected) ?? null;
  const dirty = key(scene) !== savedKey;
  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const est = useMemo(() => estimateFromScene(scene, { products: productMap, rates }), [scene, productMap, rates]);
  const accent = accentFor(scene.room.type);
  const overlapsList = useMemo(() => findOverlaps(scene), [scene]);
  const currentVersion = versions.find((v) => v.id === versionId) ?? null;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* ───────── mutations ───────── */

  const updateObj = useCallback(
    (id: string, fn: (o: SceneObject) => SceneObject, liveMode = false) => {
      const apply = (s: DesignScene) => ({ ...s, objects: s.objects.map((o) => (o.id === id ? clampToRoom(fn(o), s.room.width, s.room.depth) : o)) });
      if (liveMode) h.live(apply);
      else h.commit(apply);
    },
    [h],
  );

  const onMove = useCallback((id: string, x: number, z: number) => updateObj(id, (o) => ({ ...o, position: [x, o.position[1], z] }), true), [updateObj]);

  const add = (t: FixtureTemplate) => {
    const o = placeFixture(t, scene);
    h.commit((s) => ({ ...s, objects: [...s.objects, o] }));
    setSelected(o.id);
    setMtab("edit");
  };
  const remove = (id: string) => {
    h.commit((s) => ({ ...s, objects: s.objects.filter((o) => o.id !== id) }));
    setSelected(null);
  };
  const duplicate = (id: string) => {
    const o = scene.objects.find((x) => x.id === id);
    if (!o) return;
    const copy = clampToRoom({ ...o, id: `${o.kind}-${Math.random().toString(36).slice(2, 10)}`, position: [o.position[0] + 0.15, o.position[1], o.position[2] + 0.15] }, W, D);
    h.commit((s) => ({ ...s, objects: [...s.objects, copy] }));
    setSelected(copy.id);
  };
  const rotate = (id: string, dir: 1 | -1) => updateObj(id, (o) => ({ ...o, rotationY: Math.round((o.rotationY + (dir * Math.PI) / 2) / (Math.PI / 2)) * (Math.PI / 2) }));
  const snap = (id: string) => updateObj(id, (o) => snapToWall(o, W, D));
  const setRoom = (fn: (r: DesignScene["room"]) => DesignScene["room"], liveMode = false) => {
    const apply = (s: DesignScene) => {
      const room = fn(s.room);
      return { ...s, room, objects: s.objects.map((o) => clampToRoom(o, room.width, room.depth)) };
    };
    if (liveMode) h.live(apply);
    else h.commit(apply);
  };

  /* ───────── keyboard ───────── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement as HTMLElement | null;
      if (el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable)) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) h.redo();
        else h.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        h.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        setSaveOpen(true);
        return;
      }
      if (!sel) return;
      const step = (e.shiftKey ? 6 : 1) * 0.0254;
      const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
      if (moves[e.key]) {
        e.preventDefault();
        const [dx, dz] = moves[e.key];
        updateObj(sel.id, (o) => ({ ...o, position: [o.position[0] + dx, o.position[1], o.position[2] + dz] }));
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        remove(sel.id);
      } else if (mod && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicate(sel.id);
      } else if (e.key.toLowerCase() === "r") {
        rotate(sel.id, e.shiftKey ? -1 : 1);
      } else if (e.key === "Escape") {
        setSelected(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  /* ───────── camera ───────── */

  const presets = {
    corner: { position: [-(W * 0.9 + 1.6), 2.9, D * 1.1 + 2.2] as [number, number, number], target: [0, 0.9, 0] as [number, number, number] },
    top: { position: [0, Math.max(W, D) * 2.3 + 1.2, 0.02] as [number, number, number], target: [0, 0, 0] as [number, number, number] },
    eye: { position: [-W / 2 + 0.35, 1.6, D / 2 - 0.3] as [number, number, number], target: [W * 0.2, 1.15, -D * 0.3] as [number, number, number] },
  };
  const go = (p: keyof typeof presets) => {
    setMode("3d");
    setView({ key: Date.now(), ...presets[p] });
  };

  /* ───────── persistence ───────── */

  const doSaveVersion = async (name: string) => {
    setBusy("version");
    const res = await actions.saveVersion(project.id, name, scene);
    setBusy(null);
    if (!res.ok) return (setToast({ t: res.error, tone: "error" }), null);
    const v: VersionInfo = { ...res.version, scene };
    setVersions((vs) => [v, ...vs]);
    setVersionId(v.id);
    setSavedKey(key(scene));
    setSaveOpen(false);
    setToast({ t: `Saved “${v.name}”` });
    return v;
  };
  const doSaveEstimate = async () => {
    let vid = versionId;
    if (dirty || !vid) {
      const v = await doSaveVersion(currentVersion && !dirty ? currentVersion.name : `Option ${versions.length + 1}`);
      if (!v) return;
      vid = v.id;
    }
    setBusy("estimate");
    const res = await actions.saveEstimate(project.id, vid);
    setBusy(null);
    if (!res.ok) return setToast({ t: res.error, tone: "error" });
    setEstimate({ total_cents: res.estimate.total_cents, created_at: res.estimate.created_at, version_id: vid });
    setToast({ t: `Estimate saved to the project · ${usd(res.estimate.total_cents / 100)}` });
  };
  const loadVersion = (v: VersionInfo) => {
    if (dirty && !window.confirm("Discard unsaved changes and open this version?")) return;
    h.reset(v.scene);
    setVersionId(v.id);
    setSavedKey(key(v.scene));
    setSelected(null);
    setVersionsOpen(false);
  };

  /* ───────── panels ───────── */

  const library = (
    <div className="pb-6">
      {fixtureGroups(scene.room.type).map((g) => (
        <div key={g} className="px-4 pt-5">
          <p className="eyebrow mb-2 px-1">{g}</p>
          <div className="grid grid-cols-1 gap-1">
            {fixturesFor(scene.room.type).filter((f) => f.group === g).map((f) => (
              <button key={f.key} onClick={() => add(f)} className="group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/[0.05]">
                <span className="min-w-0">
                  <span className="block truncate text-[13px]">{f.label}</span>
                  <span className="block font-mono text-[10px] text-white/35">
                    {ftIn(f.size[0])} × {ftIn(f.size[2])}
                  </span>
                </span>
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-line-strong text-[14px] leading-none text-white/50 transition-colors group-hover:border-white group-hover:bg-white group-hover:text-black">
                  +
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="px-5 pt-6 text-[11.5px] leading-relaxed text-white/35">
        {products.some((p) => p.studio_kind && !p.archived)
          ? "Generic fixtures at typical sizes. Select one in the room to swap it for a real product from the catalog."
          : "Generic fixtures at typical sizes. Real products appear here once they're added to the catalog and linked to the 3D studio."}
      </p>
    </div>
  );

  const layers = (
    <div className="px-3 py-4">
      {scene.objects.length === 0 && <p className="px-2 text-[13px] text-white/40">The room is empty. Add fixtures from the library.</p>}
      {scene.objects.map((o) => (
        <div key={o.id} className={`group flex items-center gap-2 rounded-xl px-3 py-2 ${selected === o.id ? "bg-white/[0.08]" : "hover:bg-white/[0.04]"}`}>
          <button onClick={() => setSelected(o.id)} onMouseEnter={() => setHovered(o.id)} onMouseLeave={() => setHovered(null)} className="min-w-0 flex-1 text-left">
            <span className="block truncate text-[13px]">{o.label}</span>
            <span className="block font-mono text-[10px] text-white/35">
              {ftIn(o.size[0])} × {ftIn(o.size[2])}
            </span>
          </button>
          <button
            onClick={() => remove(o.id)}
            aria-label={`Remove ${o.label}`}
            className="rounded-full p-1.5 text-white/30 opacity-0 transition hover:text-white group-hover:opacity-100 focus:opacity-100"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );

  const objectInspector = sel && (
    <div>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-5">
        <div className="min-w-0 flex-1">
          <input
            value={sel.label}
            onChange={(e) => updateObj(sel.id, (o) => ({ ...o, label: e.target.value.slice(0, 120) }), true)}
            onBlur={h.endLive}
            aria-label="Name"
            className="w-full truncate bg-transparent text-[17px] tracking-tight outline-none focus:underline"
          />
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">{sel.kind.replace(/_/g, " ")}</p>
        </div>
        <button onClick={() => setSelected(null)} className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/40 hover:text-white">
          Room ↗
        </button>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-line px-4 py-3">
        <IconBtn label="Rotate left 90° (Shift+R)" onClick={() => rotate(sel.id, -1)}>
          <path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5" />
        </IconBtn>
        <IconBtn label="Rotate right 90° (R)" onClick={() => rotate(sel.id, 1)}>
          <path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5" />
        </IconBtn>
        <IconBtn label="Snap to nearest wall" onClick={() => snap(sel.id)}>
          <path d="M4 4v16M8 12h12M14 7l-6 5 6 5" />
        </IconBtn>
        <IconBtn label="Duplicate (Ctrl/Cmd+D)" onClick={() => duplicate(sel.id)}>
          <path d="M8 8h12v12H8zM4 16V4h12" />
        </IconBtn>
        <span className="flex-1" />
        <IconBtn label="Delete (Del)" onClick={() => remove(sel.id)}>
          <path d="M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
        </IconBtn>
      </div>

      {(() => {
        const options = products.filter((p) => p.studio_kind === sel.kind && (!p.archived || p.id === sel.productId));
        if (!options.length) return null;
        const cur = sel.productId ? productMap[sel.productId] : undefined;
        const dimsOff =
          cur && [cur.width_m, cur.height_m, cur.depth_m].some((v, i) => v != null && Math.abs(v - sel.size[i]) > 0.013);
        return (
          <Section label="Product" right={cur ? "from catalog" : "generic"}>
            <div className="space-y-1.5">
              <ProductOption
                active={!sel.productId}
                title="Generic fixture"
                sub="Typical size · planning allowance"
                onClick={() => updateObj(sel.id, (o) => ({ ...o, productId: null }))}
              />
              {options.map((p) => (
                <ProductOption
                  key={p.id}
                  active={sel.productId === p.id}
                  title={p.name}
                  sub={[p.manufacturer, dimsLabel(p)].filter(Boolean).join(" · ")}
                  price={priceLabel(p)}
                  checked={p.price_checked_at}
                  archived={p.archived}
                  onClick={() =>
                    updateObj(sel.id, (o) => ({
                      ...o,
                      productId: p.id,
                      label: p.name.slice(0, 120),
                      size: clampSize(o, [p.width_m ?? o.size[0], p.height_m ?? o.size[1], p.depth_m ?? o.size[2]]),
                      finish: p.finish_key ?? o.finish,
                    }))
                  }
                />
              ))}
            </div>
            {dimsOff && <p className="mt-3 text-[11.5px] leading-relaxed text-amber-200/80">The size here differs from the product&apos;s listed size. The studio keeps fixtures within typical limits.</p>}
            {cur?.product_url && (
              <a href={cur.product_url} target="_blank" rel="noreferrer noopener" className="mt-3 inline-block font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45 underline-offset-4 hover:text-white hover:underline">
                Product page ↗
              </a>
            )}
          </Section>
        );
      })()}

      <Section label="Size">
        {(["Width", "Height", "Depth"] as const).map((l, i) => {
          const lim = SIZE_LIMITS[sel.kind][i];
          if (lim[1] - lim[0] < 0.02) return null;
          return (
            <LengthSlider
              key={l}
              label={l}
              value={sel.size[i]}
              min={lim[0]}
              max={lim[1]}
              onLive={(v) =>
                updateObj(
                  sel.id,
                  (o) => {
                    const s = [...o.size] as [number, number, number];
                    s[i] = v;
                    return { ...o, size: clampSize(o, s) };
                  },
                  true,
                )
              }
              onEnd={h.endLive}
            />
          );
        })}
      </Section>

      <Section label="Position" right="from walls to edge">
        {(() => {
          const [fw, fd] = footprint(sel);
          const left = sel.position[0] - fw / 2 + W / 2;
          const back = sel.position[2] - fd / 2 + D / 2;
          return (
            <>
              <LengthSlider
                label="From left wall"
                value={Math.max(0, left)}
                min={0}
                max={Math.max(0, W - fw)}
                onLive={(v) => updateObj(sel.id, (o) => ({ ...o, position: [v - W / 2 + fw / 2, o.position[1], o.position[2]] }), true)}
                onEnd={h.endLive}
              />
              <LengthSlider
                label="From back wall"
                value={Math.max(0, back)}
                min={0}
                max={Math.max(0, D - fd)}
                onLive={(v) => updateObj(sel.id, (o) => ({ ...o, position: [o.position[0], o.position[1], v - D / 2 + fd / 2] }), true)}
                onEnd={h.endLive}
              />
              {MOUNT_RANGE[sel.kind] && (
                <LengthSlider
                  label={sel.kind === "pendant" ? "Height above floor" : "Mount height"}
                  value={sel.position[1]}
                  min={MOUNT_RANGE[sel.kind]![0]}
                  max={Math.min(MOUNT_RANGE[sel.kind]![1], H - sel.size[1] - 0.05)}
                  onLive={(v) => updateObj(sel.id, (o) => ({ ...o, position: [o.position[0], v, o.position[2]] }), true)}
                  onEnd={h.endLive}
                />
              )}
            </>
          );
        })()}
      </Section>

      {colorsFor(sel.kind) && (
        <Section label="Color" right={colorsFor(sel.kind)!.find((c) => c.c === sel.color)?.l}>
          <div className="flex flex-wrap gap-2">
            {colorsFor(sel.kind)!.map((c) => (
              <Swatch key={c.c} color={c.c} title={c.l} active={sel.color === c.c} onClick={() => updateObj(sel.id, (o) => ({ ...o, color: c.c }))} />
            ))}
          </div>
        </Section>
      )}

      {HAS_COUNTER[sel.kind] && (
        <Section label="Countertop" right={COUNTERS.find((c) => c.k === (sel.props?.counter ?? "quartz"))?.l}>
          <div className="flex flex-wrap gap-2">
            {COUNTERS.map((c) => (
              <Swatch key={c.k} color={c.c} title={c.l} active={(sel.props?.counter ?? "quartz") === c.k} onClick={() => h.commit((s) => ({ ...s, objects: s.objects.map((o) => (HAS_COUNTER[o.kind] ? { ...o, props: { ...o.props, counter: c.k } } : o)) }))} />
            ))}
          </div>
          <p className="mt-2.5 text-[11.5px] text-white/35">Applies to every countertop in the room.</p>
        </Section>
      )}

      {HAS_DOOR_STYLE[sel.kind] && (
        <Section label="Door style">
          <div className="flex flex-wrap gap-1.5">
            {[
              ["shaker", "Shaker"],
              ["slab", "Flat slab"],
            ].map(([k, l]) => (
              <Chip key={k} active={(sel.props?.style ?? "shaker") === k} onClick={() => h.commit((s) => ({ ...s, objects: s.objects.map((o) => (HAS_DOOR_STYLE[o.kind] ? { ...o, props: { ...o.props, style: k } } : o)) }))}>
                {l}
              </Chip>
            ))}
          </div>
          <button
            onClick={() => h.commit((s) => ({ ...s, objects: s.objects.map((o) => (HAS_DOOR_STYLE[o.kind] || o.kind === "cabinet_tall" ? { ...o, color: sel.color } : o)) }))}
            className="mt-3.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45 underline-offset-4 hover:text-white hover:underline"
          >
            Use this color on all cabinets
          </button>
        </Section>
      )}

      {sel.kind === "island" && (
        <Section label="Seating">
          <div className="flex flex-wrap gap-1.5">
            {[true, false].map((v) => (
              <Chip key={String(v)} active={(sel.props?.seating ?? true) === v} onClick={() => updateObj(sel.id, (o) => ({ ...o, props: { ...o.props, seating: v } }))}>
                {v ? "Seating overhang" : "No seating"}
              </Chip>
            ))}
          </div>
        </Section>
      )}

      {sel.kind === "media_wall" && (
        <Section label="TV opening">
          <div className="flex flex-wrap gap-1.5">
            {[55, 65, 75, 85].map((v) => (
              <Chip key={v} active={Number(sel.props?.tvSize ?? 65) === v} onClick={() => updateObj(sel.id, (o) => ({ ...o, props: { ...o.props, tvSize: v } }))}>
                {v}″
              </Chip>
            ))}
          </div>
        </Section>
      )}

      {HAS_FINISH[sel.kind] && (
        <Section label={sel.kind.startsWith("cabinet") || ["island", "wet_bar", "closet_system", "dresser", "nightstand"].includes(sel.kind) ? "Hardware finish" : "Metal finish"} right={FINISHES.find((f) => f.k === sel.finish)?.l}>
          <div className="flex flex-wrap gap-2">
            {FINISHES.map((f) => (
              <Swatch key={f.k} color={FINISH_COLORS[f.k]} title={f.l} metallic active={sel.finish === f.k} onClick={() => updateObj(sel.id, (o) => ({ ...o, finish: f.k }))} />
            ))}
          </div>
          <button
            onClick={() => h.commit((s) => ({ ...s, objects: s.objects.map((o) => (HAS_FINISH[o.kind] ? { ...o, finish: sel.finish } : o)) }))}
            className="mt-3.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45 underline-offset-4 hover:text-white hover:underline"
          >
            Apply to all fixtures
          </button>
        </Section>
      )}

      {HAS_CCT[sel.kind] && (
        <Section label="Light color">
          <div className="flex flex-wrap gap-1.5">
            {[2700, 3000, 4000].map((k) => (
              <Chip key={k} active={Number(sel.props?.cct ?? 3000) === k} onClick={() => updateObj(sel.id, (o) => ({ ...o, props: { ...o.props, cct: k } }))}>
                {k}K {k === 2700 ? "warm" : k === 3000 ? "soft" : "neutral"}
              </Chip>
            ))}
          </div>
        </Section>
      )}
    </div>
  );

  const roomInspector = (
    <div>
      <div className="border-b border-line px-5 py-5">
        <p className="text-[17px] tracking-tight">Room</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">Select an object to edit it</p>
      </div>
      <Section label="Dimensions" right={`${Math.round(est.takeoff.floorSqft)} sq ft`}>
        {(
          [
            ["width", "Width", 1.5, scene.room.type === "bathroom" ? 6 : 10],
            ["depth", "Length", 1.5, scene.room.type === "bathroom" ? 6 : 10],
            ["height", "Ceiling", 2.1, 3.6],
          ] as const
        ).map(([k, l, min, max]) => (
          <LengthSlider
            key={k}
            label={l}
            value={scene.room[k]}
            min={min}
            max={max}
            onLive={(v) => setRoom((r) => ({ ...r, [k]: v }), true)}
            onEnd={h.endLive}
            note={<SourceBadge source={roomSource[k].source} edited={roomSource[k].source !== "default" && Math.abs(scene.room[k] - roomSource[k].value) > 0.013} />}
          />
        ))}
      </Section>
      <Section label="Floor" right={FLOORS.find((f) => f.k === scene.room.floor.material)?.l}>
        <div className="flex flex-wrap gap-1.5">
          {FLOORS.map((f) => (
            <Chip key={f.k} active={scene.room.floor.material === f.k} onClick={() => setRoom((r) => (r.floor.material === f.k ? r : { ...r, floor: { ...r.floor, material: f.k, color: f.c, productId: null } }))}>
              {f.l}
            </Chip>
          ))}
        </div>
        {FLOORS.find((f) => f.k === scene.room.floor.material)?.tiled && (
          <div className="mt-3 flex items-center gap-1.5">
            <span className="mr-1 text-[12px] text-white/45">Tile</span>
            {TILE_SIZES.map((t) => (
              <Chip key={t.m} active={Math.abs((scene.room.floor.tileSize ?? 0.6) - t.m) < 0.01} onClick={() => setRoom((r) => ({ ...r, floor: { ...r.floor, tileSize: t.m } }))}>
                {t.l}
              </Chip>
            ))}
          </div>
        )}
        <SurfaceProducts
          products={products.filter((p) => p.surface_material === scene.room.floor.material && (!p.archived || p.id === scene.room.floor.productId))}
          current={scene.room.floor.productId ?? null}
          onPick={(p) =>
            setRoom((r) => ({
              ...r,
              floor: {
                ...r.floor,
                productId: p?.id ?? null,
                tileSize: p?.width_m && FLOORS.find((f) => f.k === r.floor.material)?.tiled ? Math.min(1.5, Math.max(0.05, p.width_m)) : r.floor.tileSize,
              },
            }))
          }
        />
        <div className="mt-3.5 flex items-center gap-2">
          <Chip active={!!scene.room.heatedFloor} onClick={() => setRoom((r) => ({ ...r, heatedFloor: !r.heatedFloor }))}>
            {scene.room.heatedFloor ? "✓ " : ""}Radiant floor heat
          </Chip>
        </div>
      </Section>
      <Section label={accent.label} right={accent.options.find((a) => a.k === scene.room.accentWall?.material && a.c === scene.room.accentWall?.color)?.l}>
        <div className="flex flex-wrap gap-1.5">
          {accent.options.map((a) => (
            <Chip
              key={a.l}
              active={scene.room.accentWall?.material === a.k && scene.room.accentWall?.color === a.c}
              onClick={() => setRoom((r) => ({ ...r, accentWall: { material: a.k, color: a.c } }))}
            >
              {a.l}
            </Chip>
          ))}
        </div>
        {scene.room.accentWall && (
          <SurfaceProducts
            products={products.filter((p) => p.surface_material === scene.room.accentWall!.material && (!p.archived || p.id === scene.room.accentWall!.productId))}
            current={scene.room.accentWall.productId ?? null}
            onPick={(p) => setRoom((r) => (r.accentWall ? { ...r, accentWall: { ...r.accentWall, productId: p?.id ?? null } } : r))}
          />
        )}
      </Section>
      <Section label="Wall paint" right={wallPaintName(scene.room.walls)}>
        <PaintPicker walls={scene.room.walls} paints={paints} onPick={(w) => setRoom((r) => ({ ...r, walls: w }))} />
      </Section>
    </div>
  );

  const costSummary = (
    <div className="px-5 py-5">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">Preliminary estimate</span>
        <button onClick={() => setCostOpen(true)} className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45 hover:text-white">
          Details →
        </button>
      </div>
      <p className="mt-2.5 text-[32px] leading-none tracking-[-0.03em] tabular-nums">{usd(est.total)}</p>
      <p className="mt-1.5 font-mono text-[10.5px] tabular-nums text-white/40">
        range {usd(est.low)} – {usd(est.high)}
      </p>
      <CategoryBar by={est.byCategory} />
      <button
        onClick={doSaveEstimate}
        disabled={busy !== null}
        className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full border border-line-strong text-[13px] transition-colors hover:border-white disabled:opacity-40"
      >
        {busy === "estimate" ? "Saving…" : dirty || !versionId ? "Save version & estimate" : "Save estimate to project"}
      </button>
      {estimate && (
        <p className="mt-2 text-center font-mono text-[10px] text-white/35">
          last saved {usd(estimate.total_cents / 100)} · {timeAgo(estimate.created_at)}
        </p>
      )}
    </div>
  );

  const estimateDrawer = (
    <div className="fixed inset-0 z-[60] flex justify-end bg-black/50" onClick={() => setCostOpen(false)}>
      <div className="h-full w-full max-w-[520px] overflow-y-auto border-l border-line bg-ink-2" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-center justify-between border-b border-line bg-ink-2 px-6 py-4">
          <p className="eyebrow">Takeoff & preliminary estimate</p>
          <button onClick={() => setCostOpen(false)} className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/50 hover:text-white">
            Close
          </button>
        </div>
        <div className="px-6 pt-5">
          <p className="text-[36px] leading-none tracking-[-0.03em] tabular-nums">{usd(est.total)}</p>
          <p className="mt-2 font-mono text-[11px] text-white/45">
            range {usd(est.low)} – {usd(est.high)} · {est.rateBasis}
          </p>
          {est.catalog.stale > 0 && (
            <p className="mt-3 rounded-xl border border-amber-300/30 px-3 py-2 text-[12.5px] text-amber-100/90">
              {est.catalog.stale} catalog price{est.catalog.stale === 1 ? " is" : "s are"} over 90 days old. Re-check with the supplier before quoting.
            </p>
          )}
        </div>
        <EstimateLines est={est} />
      </div>
    </div>
  );
  const assistantEl = (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[65] flex w-[min(400px,calc(100vw-2rem))] flex-col items-end gap-3">
      {aiOpen && (
        <div className="pointer-events-auto w-full">
          <AssistantPanel
            projectId={project.id}
            scene={scene}
            selectedId={selected}
            enabled={aiEnabled}
            onScene={(next) => h.commit(() => next)}
            onClose={() => setAiOpen(false)}
          />
        </div>
      )}
      {!aiOpen && (
        <button
          type="button"
          onClick={() => setAiOpen(true)}
          className="pointer-events-auto flex h-12 items-center gap-2 rounded-full bg-white pl-4 pr-5 text-[13.5px] font-medium text-black shadow-[0_12px_40px_-8px_rgba(0,0,0,0.7)] transition hover:scale-[1.03]"
        >
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <rect x="9" y="3" width="6" height="11" rx="3" />
            <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
          </svg>
          Ask the designer
        </button>
      )}
    </div>
  );

  const toastEl = toast && (
    <div
      role="status"
      className={`fixed bottom-5 left-1/2 z-[70] -translate-x-1/2 rounded-full border px-4 py-2.5 text-[13px] shadow-xl backdrop-blur ${toast.tone === "error" ? "border-red-400/40 bg-red-950/80 text-red-100" : "border-line-strong bg-black/80 text-white"}`}
    >
      {toast.t}
    </div>
  );

  /* ───────── present mode (in-home consultation) ───────── */

  const finishFixtures = scene.objects.filter((o) => HAS_FINISH[o.kind]);
  const sharedFinish = finishFixtures.length && finishFixtures.every((o) => o.finish === finishFixtures[0].finish) ? finishFixtures[0].finish : null;

  if (present) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-ink">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-4 md:px-6">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[17px] tracking-tight">{project.name}</p>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
              {ftIn(W)} × {ftIn(D)} · {currentVersion ? currentVersion.name : "Working design"}
            </p>
          </div>
          {versions.length > 1 && (
            <div className="hidden items-center gap-1.5 md:flex">
              {versions.slice(0, 5).map((v) => (
                <Chip key={v.id} active={v.id === versionId && !dirty} onClick={() => loadVersion(v)}>
                  {v.name}
                </Chip>
              ))}
            </div>
          )}
          <button onClick={() => setPresent(false)} className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-[13px] text-white/80 hover:border-white">
            Exit
          </button>
        </header>

        <section className="relative min-h-0 flex-1 bg-ink-3">
          {mode === "3d" ? (
            <RoomCanvas scene={scene} clay={false} view={view} className="absolute inset-0" camera={presets.corner.position} />
          ) : (
            <div className="absolute inset-0 grid place-items-center overflow-auto bg-paper p-6 text-black md:p-12" style={{ ["--plan-bg" as string]: "#f4f3f0" }}>
              <FloorPlan scene={scene} className="h-full max-h-[70vh] w-full max-w-[900px]" />
            </div>
          )}
          <div className="absolute left-4 top-4 flex flex-wrap gap-1.5">
            {(
              [
                ["corner", "Overview"],
                ["eye", "Standing in it"],
                ["top", "From above"],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => {
                  setMode("3d");
                  go(k);
                }}
                className="rounded-full bg-black/55 px-3.5 py-2 text-[13px] text-white/85 backdrop-blur hover:bg-black/75"
              >
                {l}
              </button>
            ))}
            <button
              onClick={() => setMode(mode === "plan" ? "3d" : "plan")}
              className={`rounded-full px-3.5 py-2 text-[13px] backdrop-blur ${mode === "plan" ? "bg-white text-black" : "bg-black/55 text-white/85 hover:bg-black/75"}`}
            >
              Floor plan
            </button>
          </div>
        </section>

        <div className="shrink-0 border-t border-line bg-ink">
          <div className="grid gap-5 px-4 py-5 md:px-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
            <div className="grid min-w-0 gap-5 md:grid-cols-2">
              <PresentRow label="Floor" value={FLOORS.find((f) => f.k === scene.room.floor.material)?.l}>
                {FLOORS.map((f) => (
                  <Swatch key={f.k} color={f.c} title={f.l} active={scene.room.floor.material === f.k} onClick={() => setRoom((r) => ({ ...r, floor: { ...r.floor, material: f.k, color: f.c } }))} />
                ))}
              </PresentRow>
              <PresentRow label={accent.present} value={accent.options.find((a) => a.k === scene.room.accentWall?.material && a.c === scene.room.accentWall?.color)?.l}>
                {accent.options.map((a) => (
                  <Swatch
                    key={a.l}
                    color={a.c}
                    title={a.l}
                    active={scene.room.accentWall?.material === a.k && scene.room.accentWall?.color === a.c}
                    onClick={() => setRoom((r) => ({ ...r, accentWall: { material: a.k, color: a.c } }))}
                  />
                ))}
              </PresentRow>
              <PresentRow label="Paint" value={wallPaintName(scene.room.walls)}>
                <PaintPicker walls={scene.room.walls} paints={paints} onPick={(w) => setRoom((r) => ({ ...r, walls: w }))} compact />
              </PresentRow>
              {finishFixtures.length > 0 && (
                <PresentRow label="Faucets & hardware" value={FINISHES.find((f) => f.k === sharedFinish)?.l ?? "Mixed"}>
                  {FINISHES.map((f) => (
                    <Swatch
                      key={f.k}
                      color={FINISH_COLORS[f.k]}
                      title={f.l}
                      metallic
                      active={sharedFinish === f.k}
                      onClick={() => h.commit((sc) => ({ ...sc, objects: sc.objects.map((o) => (HAS_FINISH[o.kind] ? { ...o, finish: f.k } : o)) }))}
                    />
                  ))}
                </PresentRow>
              )}
            </div>
            <div className="flex items-end justify-between gap-4 border-t border-line pt-4 lg:block lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Preliminary estimate</p>
                <p className="mt-2 text-[34px] leading-none tracking-[-0.03em] tabular-nums">{usd(est.total)}</p>
                <p className="mt-2 font-mono text-[11px] text-white/45">
                  range {usd(est.low)} – {usd(est.high)}
                </p>
              </div>
              <div className="flex gap-2 lg:mt-4">
                <button onClick={() => setCostOpen(true)} className="inline-flex h-10 items-center rounded-full border border-line-strong px-4 text-[13px] text-white/80 hover:border-white">
                  Breakdown
                </button>
                <button
                  onClick={() => {
                    setPresent(false);
                    setSaveOpen(true);
                  }}
                  className="inline-flex h-10 items-center rounded-full bg-white px-4 text-[13px] font-medium text-black"
                >
                  Save option
                </button>
              </div>
            </div>
          </div>
        </div>
        {costOpen && estimateDrawer}
        {toast && toastEl}
      {assistantEl}
      </div>
    );
  }

  /* ───────── render ───────── */

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink">
      {/* top bar */}
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-3 md:px-4">
        <Link
          href={backHref}
          onClick={(e) => dirty && !window.confirm("Leave without saving your changes?") && e.preventDefault()}
          className="grid h-9 w-9 place-items-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
          aria-label="Back to project"
        >
          ←
        </Link>
        <div className="min-w-0 flex-1 md:flex-none">
          <p className="truncate text-[14px] tracking-tight md:max-w-[260px]">{project.name}</p>
          <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
            {currentVersion ? currentVersion.name : "Unsaved design"}
            {dirty && <span className="text-amber-200/80"> · unsaved changes</span>}
          </p>
        </div>

        <div className="mx-auto hidden items-center gap-1 lg:flex">
          <div className="flex rounded-full border border-line p-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em]">
            {(["3d", "plan"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 ${mode === m ? "bg-white text-black" : "text-white/55 hover:text-white"}`}>
                {m === "3d" ? "3D" : "Plan"}
              </button>
            ))}
          </div>
          <span className="mx-2 h-5 w-px bg-line" />
          {(
            [
              ["corner", "Corner"],
              ["top", "Top"],
              ["eye", "Eye level"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} onClick={() => go(k)} className="rounded-full px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-white/55 hover:bg-white/10 hover:text-white">
              {l}
            </button>
          ))}
          <button
            onClick={() => setClay((c) => !c)}
            className={`rounded-full px-3 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.1em] ${clay ? "bg-white/15 text-white" : "text-white/55 hover:bg-white/10 hover:text-white"}`}
          >
            Massing
          </button>
        </div>

        <div className="flex items-center gap-0.5">
          <IconBtn label="Undo (Ctrl/Cmd+Z)" onClick={h.undo} disabled={!h.canUndo}>
            <path d="M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" />
          </IconBtn>
          <IconBtn label="Redo (Shift+Ctrl/Cmd+Z)" onClick={h.redo} disabled={!h.canRedo}>
            <path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3" />
          </IconBtn>
          <button
            onClick={() => {
              setSelected(null);
              setPresent(true);
            }}
            className="ml-1 hidden h-9 items-center rounded-full border border-line-strong px-3.5 text-[12.5px] text-white/75 hover:border-white sm:inline-flex"
            title="Full-screen view for walking a client through options"
          >
            Present
          </button>
          <div className="relative">
            <button
              onClick={() => setVersionsOpen((o) => !o)}
              className="ml-1 hidden h-9 items-center rounded-full border border-line-strong px-3.5 text-[12.5px] text-white/75 hover:border-white sm:inline-flex"
            >
              Versions <span className="ml-1.5 font-mono text-[10.5px] text-white/40">{versions.length}</span>
            </button>
            {versionsOpen && (
              <div className="absolute right-0 top-11 z-20 w-72 overflow-hidden rounded-2xl border border-line-strong bg-ink-2 shadow-2xl">
                {versions.length === 0 ? (
                  <p className="px-4 py-5 text-[13px] text-white/45">No saved versions yet. Save one to compare directions.</p>
                ) : (
                  <ul className="max-h-80 overflow-y-auto py-1.5">
                    {versions.map((v) => (
                      <li key={v.id}>
                        <button
                          onClick={() => loadVersion(v)}
                          className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-white/[0.05] ${v.id === versionId ? "text-white" : "text-white/70"}`}
                        >
                          <span className="truncate text-[13px]">{v.name}</span>
                          <span className="shrink-0 font-mono text-[10px] text-white/35">{v.id === versionId ? "open" : timeAgo(v.created_at)}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
          <div className="relative">
            <button
              onClick={() => setSaveOpen((o) => !o)}
              disabled={busy !== null}
              className="ml-1 inline-flex h-9 items-center rounded-full bg-white px-4 text-[12.5px] font-medium text-black disabled:opacity-50"
            >
              {busy === "version" ? "Saving…" : "Save"}
            </button>
            {saveOpen && (
              <SavePopover
                defaultName={dirty || !currentVersion ? `Option ${versions.length + 1}` : currentVersion.name}
                onCancel={() => setSaveOpen(false)}
                onSave={doSaveVersion}
                busy={busy === "version"}
              />
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[260px_minmax(0,1fr)_330px]">
        {/* left */}
        <aside className="hidden min-h-0 flex-col border-r border-line lg:flex">
          <div className="grid grid-cols-2 border-b border-line font-mono text-[10.5px] uppercase tracking-[0.12em]">
            {(["add", "layers"] as const).map((t) => (
              <button key={t} onClick={() => setLeftTab(t)} className={`relative py-3 ${leftTab === t ? "text-white" : "text-white/40 hover:text-white/70"}`}>
                {t === "add" ? "Add" : `Layers ${scene.objects.length}`}
                {leftTab === t && <span className="absolute inset-x-6 bottom-0 h-px bg-white" />}
              </button>
            ))}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{leftTab === "add" ? library : layers}</div>
        </aside>

        {/* viewport */}
        <section className="relative h-[52vh] shrink-0 bg-ink-3 lg:h-auto">
          {mode === "3d" ? (
            <RoomCanvas
              scene={scene}
              clay={clay}
              selectedId={selected}
              hoveredId={hovered}
              onSelect={setSelected}
              onHover={setHovered}
              onMove={onMove}
              onMoveEnd={h.endLive}
              view={view}
              className="absolute inset-0"
              camera={presets.corner.position}
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center overflow-auto bg-paper p-6 text-black md:p-12" style={{ ["--plan-bg" as string]: "#f4f3f0" }}>
              <FloorPlan scene={scene} selectedId={selected} onSelect={setSelected} className="h-full max-h-[78vh] w-full max-w-[900px]" />
            </div>
          )}
          <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-white/10 bg-black/55 px-3 py-2 font-mono text-[10px] uppercase leading-relaxed tracking-[0.12em] text-white/70 backdrop-blur md:left-4 md:top-4">
            {ftIn(W)} × {ftIn(D)} · ceiling {ftIn(H)}
          </div>
          {overlapsList.length > 0 && (
            <div className="absolute bottom-3 left-3 max-w-[calc(100%-24px)] rounded-full border border-amber-300/30 bg-black/60 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-amber-200 backdrop-blur md:bottom-4 md:left-4">
              <button onClick={() => setSelected(overlapsList[0][0].id)} className="truncate text-left">
                ● {overlapsList[0][0].label} overlaps {overlapsList[0][1].label}
                {overlapsList.length > 1 ? ` (+${overlapsList.length - 1})` : ""}
              </button>
            </div>
          )}
          {/* mobile view controls */}
          <div className="absolute right-3 top-3 flex gap-1 lg:hidden">
            {(["3d", "plan"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1.5 font-mono text-[10px] uppercase ${mode === m ? "bg-white text-black" : "bg-black/50 text-white/70"}`}>
                {m === "3d" ? "3D" : "Plan"}
              </button>
            ))}
          </div>
          {mode === "3d" && (
            <p className="pointer-events-none absolute bottom-4 right-4 hidden font-mono text-[10px] uppercase tracking-[0.12em] text-white/35 xl:block">
              Drag objects to move · arrows nudge 1″ · R rotates
            </p>
          )}
        </section>

        {/* right (desktop) */}
        <aside className="hidden min-h-0 flex-col border-l border-line lg:flex">
          <div className="min-h-0 flex-1 overflow-y-auto">{sel ? objectInspector : roomInspector}</div>
          <div className="shrink-0 border-t border-line">{costSummary}</div>
        </aside>

        {/* mobile panels */}
        <div className="flex min-h-0 flex-1 flex-col lg:hidden">
          <nav className="grid shrink-0 grid-cols-3 border-y border-line font-mono text-[10.5px] uppercase tracking-[0.12em]">
            {(
              [
                ["add", "Add"],
                ["edit", sel ? "Edit" : "Room"],
                ["cost", usd(est.total)],
              ] as [MobileTab, string][]
            ).map(([k, l]) => (
              <button key={k} onClick={() => setMtab(k)} className={`py-3 ${mtab === k ? "bg-white/[0.06] text-white" : "text-white/45"}`}>
                {l}
              </button>
            ))}
          </nav>
          <div className="min-h-0 flex-1 overflow-y-auto">
            {mtab === "add" && library}
            {mtab === "edit" && (sel ? objectInspector : roomInspector)}
            {mtab === "cost" && (
              <>
                {costSummary}
                <EstimateLines est={est} />
              </>
            )}
          </div>
        </div>
      </div>

      {costOpen && estimateDrawer}
      {toast && toastEl}
      {assistantEl}
    </div>
  );
}

function ProductOption({ active, title, sub, price, checked, archived, onClick }: { active: boolean; title: string; sub?: string; price?: string | null; checked?: string | null; archived?: boolean; onClick: () => void }) {
  const stale = price && isStale(checked ?? null);
  return (
    <button onClick={onClick} aria-pressed={active} className={`flex w-full items-start justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors ${active ? "border-white bg-white/[0.06]" : "border-line hover:border-white/40"}`}>
      <span className="min-w-0">
        <span className="block truncate text-[13px]">{title}</span>
        {sub && <span className="block truncate text-[11px] text-white/40">{sub}</span>}
        {archived && <span className="block text-[11px] text-amber-200/80">Archived in the catalog</span>}
      </span>
      <span className="shrink-0 text-right">
        {price ? (
          <>
            <span className="block text-[12.5px] tabular-nums">{price}</span>
            <span className={`block font-mono text-[9.5px] ${stale ? "text-amber-200" : "text-white/35"}`}>{stale ? "re-check" : checkedLabel(checked ?? null)}</span>
          </>
        ) : price === null ? (
          <span className="block text-[11px] text-white/35">no price</span>
        ) : null}
      </span>
    </button>
  );
}

function SurfaceProducts({ products, current, onPick }: { products: StudioCatalogProduct[]; current: string | null; onPick: (p: StudioCatalogProduct | null) => void }) {
  if (!products.length) return null;
  return (
    <div className="mt-3.5 space-y-1.5">
      <p className="text-[12px] text-white/45">Product</p>
      <ProductOption active={!current} title="Generic finish" sub="Planning allowance" onClick={() => onPick(null)} />
      {products.map((p) => (
        <ProductOption key={p.id} active={current === p.id} title={p.name} sub={[p.manufacturer, p.width_m ? `${Math.round((p.width_m / 0.0254) * 10) / 10}″ tile` : null].filter(Boolean).join(" · ")} price={priceLabel(p)} checked={p.price_checked_at} archived={p.archived} onClick={() => onPick(p)} />
      ))}
    </div>
  );
}

function PresentRow({ label, value, children }: { label: string; value?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 flex items-baseline gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">
        {label}
        {value && <span className="normal-case tracking-normal text-white/70">{value}</span>}
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function SavePopover({ defaultName, onSave, onCancel, busy }: { defaultName: string; onSave: (n: string) => void; onCancel: () => void; busy: boolean }) {
  const [name, setName] = useState(defaultName);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.select(), []);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name.trim());
      }}
      className="absolute right-0 top-11 z-20 w-72 rounded-2xl border border-line-strong bg-ink-2 p-4 shadow-2xl"
    >
      <label className="eyebrow mb-2 block" htmlFor="vname">
        Save as new version
      </label>
      <input
        ref={ref}
        id="vname"
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        className="w-full rounded-xl border border-line-strong bg-transparent px-3 py-2.5 text-[14px] outline-none focus:border-white"
      />
      <p className="mt-2 text-[11.5px] text-white/40">Versions are kept side by side. Earlier ones are never overwritten.</p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="h-9 rounded-full px-4 text-[12.5px] text-white/60 hover:text-white">
          Cancel
        </button>
        <button type="submit" disabled={busy || !name.trim()} className="h-9 rounded-full bg-white px-4 text-[12.5px] font-medium text-black disabled:opacity-40">
          {busy ? "Saving…" : "Save version"}
        </button>
      </div>
    </form>
  );
}

function CategoryBar({ by }: { by: Record<Category, number> }) {
  const sum = Object.values(by).reduce((a, b) => a + b, 0) || 1;
  const shade: Record<Category, string> = { Surfaces: "bg-white", Fixtures: "bg-white/55", "Labor & trades": "bg-white/25" };
  return (
    <div className="mt-3.5">
      <div className="flex h-1.5 overflow-hidden rounded-full bg-white/5">
        {(Object.keys(by) as Category[]).map((k) => (
          <div key={k} className={`${shade[k]} transition-[width] duration-500`} style={{ width: `${(by[k] / sum) * 100}%` }} />
        ))}
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9.5px] text-white/40">
        {(Object.keys(by) as Category[]).map((k) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={`h-1.5 w-1.5 rounded-full ${shade[k]}`} />
            {k} {Math.round((by[k] / sum) * 100)}%
          </span>
        ))}
      </div>
    </div>
  );
}

function EstimateLines({ est }: { est: ReturnType<typeof estimateFromScene> }) {
  return (
    <div className="px-6 pb-8">
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
        {[
          ["Floor", `${Math.round(est.takeoff.floorSqft)} sq ft`],
          [est.takeoff.cabinetLf !== undefined ? "Backsplash / feature wall" : "Wet-wall tile", `${Math.round(est.takeoff.wetWallTileSqft)} sq ft`],
          ...(est.takeoff.cabinetLf ? [["Cabinetry", `${est.takeoff.cabinetLf.toFixed(1)} lf`]] : []),
          ...(est.takeoff.counterSqft ? [["Countertops", `${Math.round(est.takeoff.counterSqft)} sq ft`]] : []),
          ["Floor tiles", est.takeoff.floorTiles ? `${est.takeoff.floorTiles} pcs · ${est.takeoff.floorBoxes} bx` : "n/a"],
          ["Paint", `${Math.round(est.takeoff.paintSqft)} sq ft`],
          ["Baseboard", `${Math.round(est.takeoff.baseboardLf)} lf`],
          ["Priced items", String(est.takeoff.fixtures)],
        ].map(([k, v]) => (
          <div key={k} className="bg-ink-2 px-3.5 py-3">
            <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/35">{k}</p>
            <p className="mt-1 text-[14px] tabular-nums">{v}</p>
          </div>
        ))}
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
      <p className="mt-6 text-[11.5px] leading-relaxed text-white/40">
        Quantities come from this design. Prices are planning allowances, not quotes, and stay preliminary until a contractor verifies measurements and pricing.
      </p>
    </div>
  );
}
