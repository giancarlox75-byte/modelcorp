import type { FinishKey, ObjectKind, RoomType, SurfaceMaterialKey } from "@/lib/design/types";

export const FLOORS: { k: SurfaceMaterialKey; l: string; c: string; tiled: boolean }[] = [
  { k: "porcelain_tile", l: "Porcelain", c: "#d9d6d0", tiled: true },
  { k: "marble", l: "Marble", c: "#efeeea", tiled: true },
  { k: "ceramic_tile", l: "Ceramic", c: "#c9c4bb", tiled: true },
  { k: "hardwood", l: "White oak", c: "#b48c62", tiled: false },
  { k: "luxury_vinyl", l: "Luxury vinyl", c: "#9a7b5c", tiled: false },
  { k: "concrete", l: "Microcement", c: "#9d9b97", tiled: false },
];

export const ACCENTS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "marble", l: "Marble slab", c: "#f2f1ee" },
  { k: "subway_tile", l: "Subway", c: "#f4f4f2" },
  { k: "subway_tile", l: "Zellige noir", c: "#262626" },
  { k: "natural_stone", l: "Stone", c: "#8d877e" },
  { k: "porcelain_tile", l: "Large porcelain", c: "#d8d4cc" },
  { k: "paint", l: "Paint only", c: "#ecebe7" },
];

export const BACKSPLASHES: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "subway_tile", l: "White subway", c: "#f4f4f2" },
  { k: "subway_tile", l: "Zellige green", c: "#4f6b5c" },
  { k: "subway_tile", l: "Zellige noir", c: "#262626" },
  { k: "marble", l: "Marble slab", c: "#f2f1ee" },
  { k: "porcelain_tile", l: "Large porcelain", c: "#d8d4cc" },
  { k: "natural_stone", l: "Stone", c: "#8d877e" },
  { k: "paint", l: "Paint only", c: "#f3efe6" },
];

export const FEATURE_WALLS: { k: SurfaceMaterialKey; l: string; c: string }[] = [
  { k: "paint", l: "Greige paint", c: "#cfc8bd" },
  { k: "paint", l: "Sage paint", c: "#b9c0ad" },
  { k: "paint", l: "Mist blue paint", c: "#c3ccd2" },
  { k: "paint", l: "Charcoal paint", c: "#4a4a48" },
  { k: "wallpaper", l: "Wallpaper", c: "#d9cfbf" },
  { k: "hardwood", l: "Wood paneling", c: "#9a7656" },
  { k: "natural_stone", l: "Stone veneer", c: "#8d877e" },
  { k: "paint", l: "Same as walls", c: "#ecebe7" },
];

/** Accent surface choices and their label for a room type. */
export function accentFor(type: RoomType): { label: string; present: string; options: { k: SurfaceMaterialKey; l: string; c: string }[] } {
  if (type === "bathroom") return { label: "Wet wall", present: "Shower wall", options: ACCENTS };
  if (type === "kitchen") return { label: "Backsplash", present: "Backsplash", options: BACKSPLASHES };
  return { label: "Feature wall", present: "Feature wall", options: FEATURE_WALLS };
}

export const COUNTERS: { k: string; l: string; c: string }[] = [
  { k: "quartz", l: "Quartz", c: "#efeeea" },
  { k: "marble", l: "Marble", c: "#f2f1ee" },
  { k: "granite", l: "Granite", c: "#56534f" },
  { k: "soapstone", l: "Soapstone", c: "#3d403f" },
  { k: "butcher_block", l: "Butcher block", c: "#b48c62" },
  { k: "laminate", l: "Laminate", c: "#d9d6d0" },
];

/** Kinds that carry a countertop and a cabinet door style. */
export const HAS_COUNTER: Partial<Record<ObjectKind, boolean>> = { cabinet_base: true, cabinet_sink: true, island: true, wet_bar: true };
export const HAS_DOOR_STYLE: Partial<Record<ObjectKind, boolean>> = { cabinet_base: true, cabinet_sink: true, cabinet_wall: true, island: true, wet_bar: true };

export const PAINTS = [
  { l: "Bone", c: "#ecebe7" },
  { l: "Warm white", c: "#f3efe6" },
  { l: "Greige", c: "#cfc8bd" },
  { l: "Sage", c: "#b9c0ad" },
  { l: "Mist blue", c: "#c3ccd2" },
  { l: "Charcoal", c: "#4a4a48" },
];

export const TILE_SIZES = [
  { m: 0.3, l: "12″" },
  { m: 0.6, l: "24″" },
  { m: 0.9, l: "36″" },
];

export const FINISHES: { k: FinishKey; l: string }[] = [
  { k: "polished_chrome", l: "Chrome" },
  { k: "brushed_nickel", l: "Nickel" },
  { k: "matte_black", l: "Matte black" },
  { k: "brushed_gold", l: "Brushed gold" },
  { k: "oil_rubbed_bronze", l: "Bronze" },
];

const CABINET = [
  { l: "Graphite", c: "#2a2a2a" },
  { l: "Chalk", c: "#f1efea" },
  { l: "Walnut", c: "#6b5a45" },
  { l: "White oak", c: "#b48c62" },
  { l: "Forest", c: "#3b4a42" },
  { l: "Navy", c: "#2c3646" },
];
const CERAMIC = [
  { l: "White", c: "#f7f7f5" },
  { l: "Bisque", c: "#ebe5da" },
  { l: "Matte black", c: "#2b2b2b" },
];
const TEXTILE = [
  { l: "Oat", c: "#e9e4da" },
  { l: "White", c: "#f6f5f2" },
  { l: "Charcoal", c: "#444442" },
  { l: "Clay", c: "#b9846a" },
];

export function colorsFor(kind: ObjectKind): { l: string; c: string }[] | null {
  if (kind.startsWith("vanity") || kind === "shelf" || kind.startsWith("cabinet_") || ["island", "builtin_shelves", "media_wall", "closet_system", "wet_bar", "fireplace"].includes(kind)) return CABINET;
  if (["sofa", "armchair", "bed"].includes(kind)) return [...TEXTILE, { l: "Stone", c: "#a9a39a" }, { l: "Navy", c: "#2c3646" }];
  if (["coffee_table", "dining_table", "nightstand", "dresser", "desk"].includes(kind)) return [
    { l: "Walnut", c: "#6b5a45" },
    { l: "White oak", c: "#b48c62" },
    { l: "Black", c: "#2b2b2b" },
    { l: "White", c: "#f1efea" },
  ];
  if (kind === "rug") return [
    { l: "Oat", c: "#d8d1c4" },
    { l: "Stone", c: "#bdb5a7" },
    { l: "Charcoal", c: "#4a4a48" },
    { l: "Rust", c: "#a5674a" },
    { l: "Blue", c: "#56657a" },
  ];
  if (kind === "tub_freestanding" || kind === "tub_builtin" || kind === "toilet") return CERAMIC;
  if (kind === "towel_rack") return TEXTILE;
  if (kind === "plant") return [
    { l: "Fern", c: "#3d4a3a" },
    { l: "Olive", c: "#5b6a48" },
    { l: "Deep green", c: "#2c3a2c" },
  ];
  return null;
}

export const HAS_FINISH: Partial<Record<ObjectKind, boolean>> = {
  vanity_single: true,
  vanity_double: true,
  vanity_floating: true,
  tub_freestanding: true,
  tub_builtin: true,
  shower_walkin: true,
  toilet: true,
  mirror: true,
  pendant: true,
  towel_rack: true,
  cabinet_base: true,
  cabinet_sink: true,
  cabinet_wall: true,
  cabinet_tall: true,
  island: true,
  wet_bar: true,
  closet_system: true,
  dresser: true,
  nightstand: true,
};

export const HAS_CCT: Partial<Record<ObjectKind, boolean>> = { mirror: true, pendant: true, recessed_light: true };
