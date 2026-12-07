/**
 * Parametric fixture library and layout helpers for the studio. These are
 * generic parametric models with typical dimensions, not supplier products;
 * catalog products (catalog_products) attach via SceneObject.productId.
 */
import type { DesignScene, ObjectKind, SceneObject } from "./types";
import { SIZE_LIMITS } from "./types";
import { starterBathroom } from "./presets";

export interface FixtureTemplate {
  key: string;
  group: "Vanities" | "Bathing" | "Toilets" | "Mirrors & lighting" | "Accessories";
  kind: ObjectKind;
  label: string;
  size: [number, number, number];
  /** Bottom elevation in meters (0 = on the floor). */
  y: number;
  color: string;
  props?: SceneObject["props"];
}

export const FIXTURES: FixtureTemplate[] = [
  { key: "fv36", group: "Vanities", kind: "vanity_floating", label: "Floating vanity, 36″", size: [0.91, 0.5, 0.5], y: 0.32, color: "#2a2a2a" },
  { key: "fv60", group: "Vanities", kind: "vanity_floating", label: "Floating double vanity, 60″", size: [1.52, 0.5, 0.5], y: 0.32, color: "#2a2a2a" },
  { key: "v30", group: "Vanities", kind: "vanity_single", label: "Vanity, 30″", size: [0.76, 0.86, 0.55], y: 0, color: "#f1efea" },
  { key: "v60", group: "Vanities", kind: "vanity_double", label: "Double vanity, 60″", size: [1.52, 0.86, 0.55], y: 0, color: "#f1efea" },
  { key: "tubfs", group: "Bathing", kind: "tub_freestanding", label: "Freestanding tub, 65″", size: [1.65, 0.6, 0.8], y: 0, color: "#f7f7f5" },
  { key: "tubbi", group: "Bathing", kind: "tub_builtin", label: "Alcove tub, 60″", size: [1.52, 0.55, 0.8], y: 0, color: "#f7f7f5" },
  { key: "sh48", group: "Bathing", kind: "shower_walkin", label: "Walk-in shower, 48″", size: [1.22, 2.1, 0.91], y: 0, color: "#ffffff" },
  { key: "sh60", group: "Bathing", kind: "shower_walkin", label: "Walk-in shower, 60″", size: [1.52, 2.1, 1.07], y: 0, color: "#ffffff" },
  { key: "wc", group: "Toilets", kind: "toilet", label: "Wall-hung toilet", size: [0.38, 0.76, 0.66], y: 0, color: "#f7f7f5" },
  { key: "mir", group: "Mirrors & lighting", kind: "mirror", label: "Backlit mirror", size: [0.9, 0.8, 0.03], y: 1.1, color: "#cfd3d6", props: { cct: 3000 } },
  { key: "pend", group: "Mirrors & lighting", kind: "pendant", label: "Globe pendant", size: [0.3, 0.3, 0.3], y: 1.75, color: "#f5f1e8", props: { cct: 2700 } },
  { key: "towel", group: "Accessories", kind: "towel_rack", label: "Heated towel warmer", size: [0.5, 0.75, 0.08], y: 0.55, color: "#e9e4da" },
  { key: "shelf", group: "Accessories", kind: "shelf", label: "Floating shelf", size: [0.9, 0.04, 0.2], y: 1.5, color: "#b48c62" },
  { key: "plant", group: "Accessories", kind: "plant", label: "Potted plant", size: [0.35, 0.9, 0.35], y: 0, color: "#3d4a3a" },
];

/** Kinds that hang on a wall or ceiling, with an adjustable mount height [min, max]. */
export const MOUNT_RANGE: Partial<Record<ObjectKind, [number, number]>> = {
  vanity_floating: [0.2, 0.55],
  mirror: [0.6, 1.6],
  towel_rack: [0.15, 1.4],
  shelf: [0.9, 2.1],
  pendant: [1.3, 2.2],
};

/** Kinds that are drawn and checked on the floor. */
export const isFloorItem = (o: SceneObject) => o.position[1] < 0.6 && o.kind !== "plant" && o.kind !== "towel_rack" && o.kind !== "pendant" && o.kind !== "shelf" && o.kind !== "mirror";

export function footprint(o: Pick<SceneObject, "size" | "rotationY">): [number, number] {
  const turned = Math.abs(Math.sin(o.rotationY)) > 0.5;
  return turned ? [o.size[2], o.size[0]] : [o.size[0], o.size[2]];
}

export function clampToRoom(o: SceneObject, W: number, D: number): SceneObject {
  const [fw, fd] = footprint(o);
  const hx = Math.max(0, W / 2 - fw / 2);
  const hz = Math.max(0, D / 2 - fd / 2);
  const x = Math.min(hx, Math.max(-hx, o.position[0]));
  const z = Math.min(hz, Math.max(-hz, o.position[2]));
  return x === o.position[0] && z === o.position[2] ? o : { ...o, position: [x, o.position[1], z] };
}

export type Wall = "back" | "right" | "front" | "left";

/** Push an object flat against the nearest wall, facing into the room. */
export function snapToWall(o: SceneObject, W: number, D: number, wall?: Wall): SceneObject {
  const [x, , z] = o.position;
  const dist: Record<Wall, number> = { back: z + D / 2, front: D / 2 - z, left: x + W / 2, right: W / 2 - x };
  const w = wall ?? (Object.entries(dist).sort((a, b) => a[1] - b[1])[0][0] as Wall);
  const d = o.size[2];
  const rot = { back: 0, right: -Math.PI / 2, front: Math.PI, left: Math.PI / 2 }[w];
  const pos: [number, number, number] =
    w === "back" ? [x, o.position[1], -D / 2 + d / 2] : w === "front" ? [x, o.position[1], D / 2 - d / 2] : w === "left" ? [-W / 2 + d / 2, o.position[1], z] : [W / 2 - d / 2, o.position[1], z];
  return clampToRoom({ ...o, rotationY: rot, position: pos }, W, D);
}

export function overlaps(a: SceneObject, b: SceneObject) {
  const [aw, ad] = footprint(a);
  const [bw, bd] = footprint(b);
  return Math.abs(a.position[0] - b.position[0]) < (aw + bw) / 2 - 0.01 && Math.abs(a.position[2] - b.position[2]) < (ad + bd) / 2 - 0.01;
}

export function findOverlaps(scene: DesignScene): [SceneObject, SceneObject][] {
  const items = scene.objects.filter(isFloorItem);
  const out: [SceneObject, SceneObject][] = [];
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) if (overlaps(items[i], items[j])) out.push([items[i], items[j]]);
  return out;
}

const uid = () => Math.random().toString(36).slice(2, 10);

/** New object from a template at the first free spot (walls first for wall items). */
export function placeFixture(t: FixtureTemplate, scene: DesignScene): SceneObject {
  const { width: W, depth: D } = scene.room;
  let o: SceneObject = { id: `${t.kind}-${uid()}`, kind: t.kind, label: t.label, position: [0, t.y, 0], rotationY: 0, size: [...t.size], color: t.color, finish: scene.objects[0]?.finish ?? "brushed_nickel", props: t.props ? { ...t.props } : undefined };
  if (t.kind === "pendant") return o;
  if (!isFloorItem(o) && t.kind !== "plant") return snapToWall(o, W, D, "back");
  const blockers = scene.objects.filter(isFloorItem);
  const step = 0.1;
  const cands: [number, number][] = [];
  for (let z = -D / 2; z <= D / 2; z += step) for (let x = -W / 2; x <= W / 2; x += step) cands.push([x, z]);
  cands.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  for (const [x, z] of cands) {
    const c = clampToRoom({ ...o, position: [x, t.y, z] }, W, D);
    if (!blockers.some((b) => overlaps(c, b))) return c;
  }
  o = clampToRoom(o, W, D);
  return o;
}

export function clampSize(o: SceneObject, size: [number, number, number]): [number, number, number] {
  const lim = SIZE_LIMITS[o.kind];
  return size.map((v, i) => Math.min(lim[i][1], Math.max(lim[i][0], v))) as [number, number, number];
}

/**
 * Starting design for a project: the starter layout sized to the room's
 * measurements, with anything that no longer fits removed.
 */
export function sceneForRoom(width: number, depth: number, height: number): DesignScene {
  const s = starterBathroom(width, depth, height);
  let objects = s.objects.map((o) => clampToRoom(o, width, depth));
  // Small rooms: drop the tub, then shrink the vanity to fit beside the shower.
  if (width < 2.8 || depth < 2.3) objects = objects.filter((o) => o.kind !== "tub_freestanding" && o.id !== "pendant");
  if (depth < 2.3) {
    // Shallow rooms: a 36″-deep shower, and the toilet moved toward the door wall.
    objects = objects.map((o) =>
      o.kind === "shower_walkin" ? { ...o, size: [o.size[0], o.size[1], 0.91], position: [o.position[0], 0, -depth / 2 + 0.455] } : o.kind === "toilet" ? clampToRoom({ ...o, position: [o.position[0], 0, depth / 2 - 0.2] }, width, depth) : o
    );
  }
  const shower = objects.find((o) => o.kind === "shower_walkin");
  const vanity = objects.find((o) => o.id === "vanity");
  if (shower && vanity) {
    const avail = width - shower.size[0] - 0.24;
    const vw = Math.max(0.6, Math.min(vanity.size[0], avail));
    const vx = -width / 2 + 0.08 + Math.max(vw, avail) / 2;
    objects = objects.map((o) =>
      o.id === "vanity" ? { ...o, size: [vw, o.size[1], o.size[2]], position: [vx, o.position[1], o.position[2]], label: vw >= 1.2 ? "Floating double vanity" : "Floating vanity" } : o.id === "mirror" ? { ...o, size: [Math.min(1.3, vw - 0.2), o.size[1], o.size[2]], position: [vx, o.position[1], o.position[2]] } : o
    );
  }
  return { ...s, objects };
}
