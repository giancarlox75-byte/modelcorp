/**
 * Named, validated edits to a DesignScene. The AI design assistant calls these
 * (server side) so every change it makes respects the same size limits and room
 * bounds as the editor. Each returns a new scene plus a short plain-English note.
 */
import type { DesignScene, FinishKey, RoomSpec, SceneObject, SurfaceMaterialKey, SurfaceSpec } from "./types";
import { DECOR_KINDS, SIZE_LIMITS } from "./types";
import { MOUNT_RANGE, clampSize, clampToRoom, fixturesFor, footprint, placeFixture, snapToWall, type Wall } from "./catalog";
import { COUNTERS, FINISHES, FLOORS, HAS_COUNTER, HAS_DOOR_STYLE, HAS_FINISH, PAINTS, accentFor } from "@/components/studio/options";

export type EditResult = { ok: true; scene: DesignScene; note: string } | { ok: false; error: string };

/** A paint color the assistant may apply: generic palette entries and the owner's brand colors. */
export interface PaintChoice {
  name: string;
  hex: string;
  brand?: string | null;
  code?: string | null;
}

const IN = 0.0254;
const FT = 0.3048;
const HEX = /^#[0-9a-fA-F]{6}$/;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const fmtFt = (m: number) => {
  const inches = Math.round(m / IN);
  return `${Math.floor(inches / 12)}′${inches % 12 ? ` ${inches % 12}″` : ""}`;
};

export function genericPaints(): PaintChoice[] {
  return PAINTS.map((p) => ({ name: p.l, hex: p.c }));
}

/** Finds a paint by brand code ("SW 7008"), name ("Alabaster") or hex. */
export function findPaint(query: string, paints: PaintChoice[]): PaintChoice | null {
  const q = norm(query);
  if (!q) return null;
  if (HEX.test(query.trim())) return paints.find((p) => p.hex.toLowerCase() === query.trim().toLowerCase()) ?? { name: query.trim().toUpperCase(), hex: query.trim() };
  return (
    paints.find((p) => p.code && norm(p.code) === q) ??
    paints.find((p) => norm(p.name) === q) ??
    paints.find((p) => norm(`${p.brand ?? ""}${p.name}`) === q) ??
    paints.find((p) => norm(p.name).includes(q) || (p.code && norm(p.code).includes(q))) ??
    null
  );
}

const paintSurface = (p: PaintChoice): SurfaceSpec => ({ material: "paint", color: p.hex, paint: p.brand || p.code ? { brand: p.brand ?? null, code: p.code ?? null, name: p.name } : null });
const paintLabel = (p: PaintChoice) => [p.brand, p.code, p.name].filter(Boolean).join(" ");

export function setWallPaint(scene: DesignScene, query: string, paints: PaintChoice[]): EditResult {
  const p = findPaint(query, paints);
  if (!p) return { ok: false, error: `No paint called "${query}" in the palette. Available: ${paints.map(paintLabel).slice(0, 40).join("; ")}` };
  return { ok: true, scene: { ...scene, room: { ...scene.room, walls: paintSurface(p) } }, note: `Walls painted ${paintLabel(p)} (${p.hex}).` };
}

export function setFloor(scene: DesignScene, material: SurfaceMaterialKey, tileInches?: number | null): EditResult {
  const f = FLOORS.find((x) => x.k === material);
  if (!f) return { ok: false, error: `Floor must be one of: ${FLOORS.map((x) => `${x.k} (${x.l})`).join(", ")}.` };
  const floor: SurfaceSpec = { ...scene.room.floor, material: f.k, color: f.c, productId: null };
  if (f.tiled && tileInches) floor.tileSize = Math.min(1.5, Math.max(0.05, tileInches * IN));
  return { ok: true, scene: { ...scene, room: { ...scene.room, floor } }, note: `Floor set to ${f.l}${f.tiled && tileInches ? `, ${tileInches}″ tile` : ""}.` };
}

export function setAccent(scene: DesignScene, option: string, paints: PaintChoice[]): EditResult {
  const acc = accentFor(scene.room.type);
  if (norm(option) === "none") {
    const { accentWall: _drop, ...room } = scene.room;
    void _drop;
    return { ok: true, scene: { ...scene, room: room as RoomSpec }, note: `${acc.label} removed.` };
  }
  const a = acc.options.find((o) => norm(o.l) === norm(option));
  if (a) return { ok: true, scene: { ...scene, room: { ...scene.room, accentWall: { material: a.k, color: a.c } } }, note: `${acc.label} set to ${a.l}.` };
  // A feature wall can also take any palette paint.
  const p = scene.room.type !== "bathroom" && scene.room.type !== "kitchen" ? findPaint(option, paints) : null;
  if (p) return { ok: true, scene: { ...scene, room: { ...scene.room, accentWall: paintSurface(p) } }, note: `${acc.label} painted ${paintLabel(p)}.` };
  return { ok: false, error: `${acc.label} options: ${acc.options.map((o) => o.l).join(", ")}, or "none".` };
}

export function setHeatedFloor(scene: DesignScene, on: boolean): EditResult {
  return { ok: true, scene: { ...scene, room: { ...scene.room, heatedFloor: on } }, note: on ? "Radiant floor heat added." : "Radiant floor heat removed." };
}

export function setRoomSize(scene: DesignScene, dims: { width_ft?: number | null; depth_ft?: number | null; height_ft?: number | null }): EditResult {
  const W = dims.width_ft ? Math.min(12, Math.max(1, dims.width_ft * FT)) : scene.room.width;
  const D = dims.depth_ft ? Math.min(12, Math.max(1, dims.depth_ft * FT)) : scene.room.depth;
  const H = dims.height_ft ? Math.min(5, Math.max(1.8, dims.height_ft * FT)) : scene.room.height;
  const objects = scene.objects.map((o) => clampToRoom(o.kind === "recessed_light" ? { ...o, position: [o.position[0], H - 0.03, o.position[2]] } : o, W, D));
  return { ok: true, scene: { ...scene, room: { ...scene.room, width: W, depth: D, height: H }, objects }, note: `Room is now ${fmtFt(W)} × ${fmtFt(D)}, ${fmtFt(H)} ceiling. Measure on site before pricing.` };
}

export function addFixture(scene: DesignScene, key: string, wall?: Wall | null): EditResult {
  const t = fixturesFor(scene.room.type).find((f) => f.key === key);
  if (!t) return { ok: false, error: `Unknown fixture "${key}" for this room. Use a key from the library list.` };
  let o = placeFixture(t, scene);
  const [fw, fd] = footprint(o);
  if (fw > scene.room.width || fd > scene.room.depth) return { ok: false, error: `${t.label} does not fit in this room.` };
  if (wall) o = snapToWall(o, scene.room.width, scene.room.depth, wall);
  return { ok: true, scene: { ...scene, objects: [...scene.objects, o] }, note: `Added ${t.label} (id ${o.id}).` };
}

export function removeObject(scene: DesignScene, id: string): EditResult {
  const o = scene.objects.find((x) => x.id === id);
  if (!o) return { ok: false, error: `No object with id "${id}".` };
  return { ok: true, scene: { ...scene, objects: scene.objects.filter((x) => x.id !== id) }, note: `Removed ${o.label}.` };
}

export interface ObjectChange {
  color?: string | null;
  finish?: FinishKey | null;
  width_in?: number | null;
  height_in?: number | null;
  depth_in?: number | null;
  mount_height_in?: number | null;
  wall?: Wall | null;
  x_ft?: number | null;
  z_ft?: number | null;
  rotate_deg?: number | null;
  counter?: string | null;
  door_style?: "shaker" | "slab" | null;
}

export function updateObject(scene: DesignScene, id: string, c: ObjectChange): EditResult {
  const cur = scene.objects.find((x) => x.id === id);
  if (!cur) return { ok: false, error: `No object with id "${id}".` };
  const { width: W, depth: D } = scene.room;
  let o: SceneObject = { ...cur, props: cur.props ? { ...cur.props } : undefined };
  const notes: string[] = [];
  if (c.color) {
    if (!HEX.test(c.color)) return { ok: false, error: "Colors must be hex like #3b4a42." };
    o.color = c.color;
    notes.push(`color ${c.color}`);
  }
  if (c.finish) {
    if (!HAS_FINISH[o.kind]) return { ok: false, error: `${o.label} has no metal finish.` };
    o.finish = c.finish;
    notes.push(`${FINISHES.find((f) => f.k === c.finish)?.l ?? c.finish} finish`);
  }
  if (c.width_in || c.height_in || c.depth_in) {
    const want: [number, number, number] = [c.width_in ? c.width_in * IN : o.size[0], c.height_in ? c.height_in * IN : o.size[1], c.depth_in ? c.depth_in * IN : o.size[2]];
    o.size = clampSize(o, want);
    const lim = SIZE_LIMITS[o.kind];
    if (want.some((v, i) => Math.abs(v - o.size[i]) > 0.005)) notes.push(`size limited to ${lim.map(([a, b]) => `${Math.round(a / IN)}–${Math.round(b / IN)}″`).join(" × ")} (W×H×D)`);
    notes.push(`now ${o.size.map((v) => `${Math.round(v / IN)}″`).join(" × ")}`);
  }
  if (c.mount_height_in != null) {
    const r = MOUNT_RANGE[o.kind];
    if (!r) return { ok: false, error: `${o.label} sits on the floor; its height off the floor can't change.` };
    o.position = [o.position[0], Math.min(r[1], Math.max(r[0], c.mount_height_in * IN)), o.position[2]];
    notes.push(`mounted ${Math.round(o.position[1] / IN)}″ off the floor`);
  }
  if (c.rotate_deg) {
    o.rotationY = Math.round(((o.rotationY + (c.rotate_deg * Math.PI) / 180) % (2 * Math.PI)) * 1e4) / 1e4;
    notes.push(`rotated ${c.rotate_deg}°`);
  }
  if (c.x_ft != null || c.z_ft != null) {
    o.position = [c.x_ft != null ? c.x_ft * FT : o.position[0], o.position[1], c.z_ft != null ? c.z_ft * FT : o.position[2]];
    notes.push("moved");
  }
  if (c.wall) {
    o = snapToWall(o, W, D, c.wall);
    notes.push(`against the ${c.wall} wall`);
  }
  if (c.counter) {
    if (!HAS_COUNTER[o.kind]) return { ok: false, error: `${o.label} has no countertop.` };
    if (!COUNTERS.some((x) => x.k === c.counter)) return { ok: false, error: `Countertop must be one of ${COUNTERS.map((x) => x.k).join(", ")}.` };
    o.props = { ...o.props, counter: c.counter };
    notes.push(`${c.counter} top`);
  }
  if (c.door_style) {
    if (!HAS_DOOR_STYLE[o.kind]) return { ok: false, error: `${o.label} has no cabinet doors.` };
    o.props = { ...o.props, style: c.door_style };
    notes.push(`${c.door_style} doors`);
  }
  o = clampToRoom(o, W, D);
  return { ok: true, scene: { ...scene, objects: scene.objects.map((x) => (x.id === id ? o : x)) }, note: `${o.label}: ${notes.join(", ") || "no change"}.` };
}

/** Whole-room changes a designer makes in one go. */
export function setAll(scene: DesignScene, what: { finish?: FinishKey | null; cabinet_color?: string | null; counter?: string | null; door_style?: "shaker" | "slab" | null }): EditResult {
  if (what.cabinet_color && !HEX.test(what.cabinet_color)) return { ok: false, error: "Colors must be hex like #3b4a42." };
  if (what.counter && !COUNTERS.some((x) => x.k === what.counter)) return { ok: false, error: `Countertop must be one of ${COUNTERS.map((x) => x.k).join(", ")}.` };
  let n = 0;
  const objects = scene.objects.map((o) => {
    const next = { ...o, props: o.props ? { ...o.props } : undefined };
    let changed = false;
    if (what.finish && HAS_FINISH[o.kind]) ((next.finish = what.finish), (changed = true));
    const cab = HAS_DOOR_STYLE[o.kind] || o.kind === "cabinet_tall" || o.kind.startsWith("vanity");
    if (what.cabinet_color && cab) ((next.color = what.cabinet_color), (changed = true));
    if (what.counter && HAS_COUNTER[o.kind]) ((next.props = { ...next.props, counter: what.counter }), (changed = true));
    if (what.door_style && HAS_DOOR_STYLE[o.kind]) ((next.props = { ...next.props, style: what.door_style }), (changed = true));
    if (changed) n++;
    return changed ? next : o;
  });
  if (!n) return { ok: false, error: "Nothing in this room takes that change." };
  return { ok: true, scene: { ...scene, objects }, note: `Updated ${n} item${n === 1 ? "" : "s"}.` };
}

/** A compact text description of the scene for the assistant's context. */
export function describeScene(scene: DesignScene, paints: PaintChoice[]): string {
  const r = scene.room;
  const surf = (s?: SurfaceSpec) => (s ? (s.paint ? `${[s.paint.brand, s.paint.code, s.paint.name].filter(Boolean).join(" ")} paint (${s.color})` : `${s.material} ${s.color}${s.tileSize ? `, ${Math.round(s.tileSize / IN)}″ tile` : ""}`) : "none");
  const paintName = r.walls.paint ? surf(r.walls) : (paints.find((p) => p.hex.toLowerCase() === r.walls.color.toLowerCase())?.name ?? r.walls.color) + " paint";
  const objs = scene.objects.map((o) => {
    const [x, y, z] = o.position;
    const bits = [`${o.id}: ${o.label} [${o.kind}]`, `${o.size.map((v) => Math.round(v / IN)).join("×")}″ W×H×D`, `at x=${(x / FT).toFixed(1)}ft z=${(z / FT).toFixed(1)}ft${y > 0.05 ? ` y=${Math.round(y / IN)}″` : ""}`, `color ${o.color}`];
    if (HAS_FINISH[o.kind]) bits.push(`finish ${o.finish}`);
    if (o.props?.counter) bits.push(`counter ${o.props.counter}`);
    if (o.props?.style) bits.push(`doors ${o.props.style}`);
    if (DECOR_KINDS.includes(o.kind)) bits.push("(staging only, not priced)");
    return `- ${bits.join(", ")}`;
  });
  return [
    `Room: ${r.type}, ${fmtFt(r.width)} wide (x) × ${fmtFt(r.depth)} deep (z), ${fmtFt(r.height)} ceiling. Origin is the floor center; back wall is -z, front +z, left -x, right +x.`,
    `Floor: ${surf(r.floor)}${r.heatedFloor ? ", radiant heat" : ""}. Walls: ${paintName}. ${accentFor(r.type).label}: ${surf(r.accentWall)}.`,
    `Objects (${scene.objects.length}):`,
    ...objs,
  ].join("\n");
}
