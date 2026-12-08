/**
 * Parametric fixture library and layout helpers for the studio. These are
 * generic parametric models with typical dimensions, not supplier products;
 * catalog products (catalog_products) attach via SceneObject.productId.
 */
import type { DesignScene, ObjectKind, RoomType, SceneObject } from "./types";
import { SIZE_LIMITS } from "./types";
import { starterBathroom, starterScene } from "./presets";

export interface FixtureTemplate {
  key: string;
  group: string;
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

const CAB = "#f1efea";
const STEEL = "#c9cbcd";
const CT = { counter: "quartz", style: "shaker" };

/** Kitchen library. Cabinet sizes follow standard 3″ increments. */
export const KITCHEN_FIXTURES: FixtureTemplate[] = [
  { key: "b12", group: "Base cabinets", kind: "cabinet_base", label: "Base cabinet, 12″", size: [0.305, 0.91, 0.61], y: 0, color: CAB, props: { ...CT } },
  { key: "b18", group: "Base cabinets", kind: "cabinet_base", label: "Base cabinet, 18″", size: [0.457, 0.91, 0.61], y: 0, color: CAB, props: { ...CT } },
  { key: "b24", group: "Base cabinets", kind: "cabinet_base", label: "Base cabinet, 24″", size: [0.61, 0.91, 0.61], y: 0, color: CAB, props: { ...CT } },
  { key: "b36", group: "Base cabinets", kind: "cabinet_base", label: "Drawer base, 36″", size: [0.91, 0.91, 0.61], y: 0, color: CAB, props: { ...CT, drawers: true } },
  { key: "sb36", group: "Base cabinets", kind: "cabinet_sink", label: "Sink base, 36″", size: [0.91, 0.91, 0.61], y: 0, color: CAB, props: { ...CT } },
  { key: "sb33", group: "Base cabinets", kind: "cabinet_sink", label: "Farmhouse sink base, 33″", size: [0.84, 0.91, 0.61], y: 0, color: CAB, props: { ...CT, apron: true } },
  { key: "w24", group: "Wall & tall cabinets", kind: "cabinet_wall", label: "Wall cabinet, 24″", size: [0.61, 0.76, 0.33], y: 1.37, color: CAB },
  { key: "w36", group: "Wall & tall cabinets", kind: "cabinet_wall", label: "Wall cabinet, 36″", size: [0.91, 0.76, 0.33], y: 1.37, color: CAB },
  { key: "w36g", group: "Wall & tall cabinets", kind: "cabinet_wall", label: "Glass-front wall cabinet, 36″", size: [0.91, 0.76, 0.33], y: 1.37, color: CAB, props: { glass: true } },
  { key: "sh36", group: "Wall & tall cabinets", kind: "cabinet_wall", label: "Open shelves, 36″", size: [0.91, 0.76, 0.3], y: 1.37, color: "#b48c62", props: { open: true } },
  { key: "t24", group: "Wall & tall cabinets", kind: "cabinet_tall", label: "Pantry cabinet, 24″", size: [0.61, 2.13, 0.61], y: 0, color: CAB },
  { key: "isl", group: "Islands", kind: "island", label: "Island, 7′ with seating", size: [2.13, 0.91, 0.99], y: 0, color: "#3b4a42", props: { ...CT, seating: true } },
  { key: "isl6", group: "Islands", kind: "island", label: "Island, 6′", size: [1.83, 0.91, 0.91], y: 0, color: "#3b4a42", props: { ...CT, seating: false } },
  { key: "r30", group: "Appliances", kind: "range", label: "Range, 30″", size: [0.76, 0.91, 0.66], y: 0, color: STEEL },
  { key: "r36", group: "Appliances", kind: "range", label: "Range, 36″", size: [0.91, 0.91, 0.69], y: 0, color: STEEL },
  { key: "r48", group: "Appliances", kind: "range", label: "Pro range, 48″", size: [1.22, 0.91, 0.69], y: 0, color: STEEL },
  { key: "wo", group: "Appliances", kind: "cooktop_wall_oven", label: "Double wall oven tower, 30″", size: [0.84, 2.13, 0.61], y: 0, color: CAB },
  { key: "f36", group: "Appliances", kind: "fridge", label: "Refrigerator, 36″", size: [0.91, 1.78, 0.76], y: 0, color: STEEL },
  { key: "f36b", group: "Appliances", kind: "fridge", label: "Built-in refrigerator, 36″", size: [0.91, 2.13, 0.61], y: 0, color: CAB, props: { panel: true } },
  { key: "dw", group: "Appliances", kind: "dishwasher", label: "Dishwasher, 24″", size: [0.61, 0.88, 0.61], y: 0, color: STEEL },
  { key: "hood30", group: "Appliances", kind: "range_hood", label: "Range hood, 30″", size: [0.76, 0.5, 0.5], y: 1.55, color: STEEL },
  { key: "hood36", group: "Appliances", kind: "range_hood", label: "Range hood, 36″", size: [0.91, 0.5, 0.5], y: 1.55, color: STEEL },
  { key: "kpend", group: "Lighting", kind: "pendant", label: "Pendant light", size: [0.3, 0.3, 0.3], y: 1.6, color: "#f5f1e8", props: { cct: 2700 } },
  { key: "kcan", group: "Lighting", kind: "recessed_light", label: "Recessed light", size: [0.15, 0.03, 0.15], y: 2.4, color: "#ffffff", props: { cct: 3000 } },
  { key: "kstool", group: "Decor", kind: "plant", label: "Potted plant", size: [0.35, 0.9, 0.35], y: 0, color: "#3d4a3a" },
];

const BUILT_INS: FixtureTemplate[] = [
  { key: "bis", group: "Built-ins", kind: "builtin_shelves", label: "Built-in bookcase, 8′", size: [2.44, 2.3, 0.35], y: 0, color: CAB },
  { key: "mw", group: "Built-ins", kind: "media_wall", label: "Built-in media wall", size: [3.0, 2.3, 0.4], y: 0, color: CAB, props: { tvSize: 65 } },
  { key: "fp", group: "Built-ins", kind: "fireplace", label: "Electric fireplace & surround", size: [1.5, 2.3, 0.4], y: 0, color: "#e8e5df" },
  { key: "cl", group: "Built-ins", kind: "closet_system", label: "Closet system, 6′", size: [1.83, 2.3, 0.6], y: 0, color: CAB },
  { key: "wb", group: "Built-ins", kind: "wet_bar", label: "Wet bar, 8′", size: [2.44, 2.1, 0.61], y: 0, color: "#2c3646", props: { counter: "quartz", style: "slab" } },
  { key: "desk", group: "Built-ins", kind: "desk", label: "Desk", size: [1.4, 0.75, 0.65], y: 0, color: "#6b5a45" },
];
const LIGHTS: FixtureTemplate[] = [
  { key: "can", group: "Lighting", kind: "recessed_light", label: "Recessed light", size: [0.15, 0.03, 0.15], y: 2.4, color: "#ffffff", props: { cct: 2700 } },
  { key: "lpend", group: "Lighting", kind: "pendant", label: "Ceiling fixture", size: [0.4, 0.4, 0.4], y: 1.9, color: "#f5f1e8", props: { cct: 2700 } },
];
const LIVING_FURNITURE: FixtureTemplate[] = [
  { key: "sofa", group: "Furniture (staging)", kind: "sofa", label: "Sofa", size: [2.3, 0.82, 0.95], y: 0, color: "#a9a39a" },
  { key: "sect", group: "Furniture (staging)", kind: "sofa", label: "Sectional", size: [3.0, 0.82, 1.0], y: 0, color: "#7b756d" },
  { key: "arm", group: "Furniture (staging)", kind: "armchair", label: "Armchair", size: [0.85, 0.85, 0.85], y: 0, color: "#444442" },
  { key: "cof", group: "Furniture (staging)", kind: "coffee_table", label: "Coffee table", size: [1.2, 0.4, 0.6], y: 0, color: "#6b5a45" },
  { key: "din", group: "Furniture (staging)", kind: "dining_table", label: "Dining table", size: [1.8, 0.75, 0.95], y: 0, color: "#b48c62" },
  { key: "tv", group: "Furniture (staging)", kind: "tv", label: "Wall-mounted TV, 65″", size: [1.45, 0.83, 0.04], y: 1.0, color: "#111111" },
  { key: "rug", group: "Furniture (staging)", kind: "rug", label: "Area rug, 8×10", size: [2.4, 0.01, 3.0], y: 0, color: "#d8d1c4" },
  { key: "lplant", group: "Furniture (staging)", kind: "plant", label: "Potted plant", size: [0.4, 1.2, 0.4], y: 0, color: "#3d4a3a" },
];
const BED_FURNITURE: FixtureTemplate[] = [
  { key: "bedq", group: "Furniture (staging)", kind: "bed", label: "Queen bed", size: [1.6, 1.1, 2.1], y: 0, color: "#e9e4da" },
  { key: "bedk", group: "Furniture (staging)", kind: "bed", label: "King bed", size: [1.95, 1.1, 2.15], y: 0, color: "#e9e4da" },
  { key: "ns", group: "Furniture (staging)", kind: "nightstand", label: "Nightstand", size: [0.5, 0.6, 0.42], y: 0, color: "#6b5a45" },
  { key: "dr", group: "Furniture (staging)", kind: "dresser", label: "Dresser", size: [1.2, 0.8, 0.5], y: 0, color: "#6b5a45" },
  { key: "brug", group: "Furniture (staging)", kind: "rug", label: "Area rug, 8×10", size: [2.4, 0.01, 3.0], y: 0, color: "#d8d1c4" },
  { key: "bplant", group: "Furniture (staging)", kind: "plant", label: "Potted plant", size: [0.4, 1.2, 0.4], y: 0, color: "#3d4a3a" },
];

/** The fixture library offered for a room type. */
export function fixturesFor(type: RoomType): FixtureTemplate[] {
  switch (type) {
    case "kitchen":
      return KITCHEN_FIXTURES;
    case "living_room":
      return [...BUILT_INS.filter((f) => f.kind !== "closet_system" && f.kind !== "wet_bar"), ...LIGHTS, ...LIVING_FURNITURE];
    case "bedroom":
      return [...BUILT_INS.filter((f) => f.kind !== "wet_bar" && f.kind !== "media_wall"), ...LIGHTS, ...BED_FURNITURE];
    case "basement":
      return [...BUILT_INS, ...KITCHEN_FIXTURES.filter((f) => ["b24", "sb36", "w36", "f36", "dw"].includes(f.key)).map((f) => ({ ...f, group: "Kitchenette" })), ...LIGHTS, ...LIVING_FURNITURE, ...BED_FURNITURE.filter((f) => f.kind === "bed" || f.kind === "nightstand")];
    default:
      return FIXTURES;
  }
}

/** Library group names in display order. */
export function fixtureGroups(type: RoomType): string[] {
  return [...new Set(fixturesFor(type).map((f) => f.group))];
}

/** Any template for a kind (used for defaults). */
export const ALL_FIXTURES: FixtureTemplate[] = [...FIXTURES, ...KITCHEN_FIXTURES, ...BUILT_INS, ...LIGHTS, ...LIVING_FURNITURE, ...BED_FURNITURE];

/** Kinds that hang on a wall or ceiling, with an adjustable mount height [min, max]. */
export const MOUNT_RANGE: Partial<Record<ObjectKind, [number, number]>> = {
  vanity_floating: [0.2, 0.55],
  mirror: [0.6, 1.6],
  towel_rack: [0.15, 1.4],
  shelf: [0.9, 2.1],
  pendant: [1.3, 2.2],
  cabinet_wall: [1.2, 1.75],
  range_hood: [1.3, 1.95],
  tv: [0.6, 1.8],
};

/** Kinds that sit on the ceiling, wall or floor surface and never collide with floor items. */
const NOT_FLOOR: ObjectKind[] = ["plant", "towel_rack", "pendant", "shelf", "mirror", "rug", "recessed_light", "cabinet_wall", "range_hood", "tv"];

/** Kinds that are drawn and checked on the floor. */
export const isFloorItem = (o: SceneObject) => o.position[1] < 0.6 && !NOT_FLOOR.includes(o.kind);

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
  if (t.kind === "pendant" || t.kind === "rug") return o;
  if (t.kind === "recessed_light") return { ...o, position: [0, scene.room.height - 0.03, 0] };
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
export function sceneForRoom(width: number, depth: number, height: number, type: RoomType = "bathroom"): DesignScene {
  if (type !== "bathroom") return fitScene(starterScene(type, width, depth, height));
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

/** Keep a starter layout inside a room of any size: drop what can't fit, clamp the rest, and remove floor collisions. */
function fitScene(s: DesignScene): DesignScene {
  const { width: W, depth: D, height: H } = s.room;
  const kept: SceneObject[] = [];
  for (const raw of s.objects) {
    const [fw, fd] = footprint(raw);
    if (fw > W - 0.05 || fd > D - 0.05) continue;
    const top = raw.position[1] + raw.size[1];
    let obj = raw.kind === "recessed_light" ? { ...raw, position: [raw.position[0], H - 0.03, raw.position[2]] as [number, number, number] } : raw;
    if (raw.kind !== "recessed_light" && top > H) continue;
    // Items that started outside the room are dropped rather than piled on the wall.
    const [x, , z] = obj.position;
    if (Math.abs(x) > W / 2 + 0.01 || Math.abs(z) > D / 2 + 0.01) {
      if (Math.abs(x) - fw / 2 > W / 2 || Math.abs(z) - fd / 2 > D / 2) continue;
    }
    obj = clampToRoom(obj, W, D);
    if (isFloorItem(obj) && kept.some((k) => isFloorItem(k) && overlaps(k, obj))) continue;
    kept.push(obj);
  }
  return { ...s, objects: kept };
}
