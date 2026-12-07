import type { FinishKey, ObjectKind, SurfaceMaterialKey } from "@/lib/design/types";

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
  if (kind.startsWith("vanity") || kind === "shelf") return CABINET;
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
};

export const HAS_CCT: Partial<Record<ObjectKind, boolean>> = { mirror: true, pendant: true };
