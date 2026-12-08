/**
 * Design data model. This is the single source of truth for a room design.
 * The 3D renderer reads it; the editor mutates it; estimates, takeoffs and
 * documents are derived from it. It is persisted as JSON in
 * `design_versions.scene`.
 *
 * Units: meters. Origin: floor center of the room. +Y up.
 * SceneObject.position is the center of the object footprint at its BASE
 * (y = elevation of the bottom face), so wall-mounted items carry a y > 0.
 */

export type SurfaceMaterialKey =
  | "paint"
  | "ceramic_tile"
  | "porcelain_tile"
  | "subway_tile"
  | "marble"
  | "natural_stone"
  | "luxury_vinyl"
  | "hardwood"
  | "wallpaper"
  | "concrete";

export type FinishKey =
  | "matte_black"
  | "brushed_gold"
  | "polished_chrome"
  | "brushed_nickel"
  | "oil_rubbed_bronze";

export type ObjectKind =
  | "vanity_single"
  | "vanity_double"
  | "vanity_floating"
  | "tub_freestanding"
  | "tub_builtin"
  | "shower_walkin"
  | "toilet"
  | "mirror"
  | "pendant"
  | "towel_rack"
  | "shelf"
  | "plant"
  // Kitchen
  | "cabinet_base"
  | "cabinet_sink"
  | "cabinet_wall"
  | "cabinet_tall"
  | "island"
  | "range"
  | "cooktop_wall_oven"
  | "fridge"
  | "dishwasher"
  | "range_hood"
  // Living, bedroom, basement
  | "builtin_shelves"
  | "media_wall"
  | "fireplace"
  | "closet_system"
  | "wet_bar"
  | "recessed_light"
  | "sofa"
  | "armchair"
  | "coffee_table"
  | "dining_table"
  | "bed"
  | "nightstand"
  | "dresser"
  | "desk"
  | "tv"
  | "rug";

export interface SurfaceSpec {
  material: SurfaceMaterialKey;
  /** Hex color tint applied to the material. */
  color: string;
  /** Tile size in meters (tile materials only). */
  tileSize?: number;
  /** Optional link to a real catalog product (catalog_products.id). */
  productId?: string | null;
  /** The named paint color, when the color is a real brand color (brand, code and name as printed on the fan deck). */
  paint?: { brand: string | null; code: string | null; name: string } | null;
}

export interface RoomSpec {
  type: RoomType;
  width: number; // X
  depth: number; // Z
  height: number; // Y
  floor: SurfaceSpec;
  walls: SurfaceSpec;
  /** Accent / wet-wall surface (shower walls, vanity backsplash). */
  accentWall?: SurfaceSpec;
  heatedFloor?: boolean;
}

export interface SceneObject {
  id: string;
  kind: ObjectKind;
  label: string;
  position: [number, number, number];
  rotationY: number;
  /** Width, height, depth in meters. Editor clamps to kind constraints. */
  size: [number, number, number];
  color: string;
  finish: FinishKey;
  /** Optional link to a real catalog product (catalog_products.id). */
  productId?: string | null;
  props?: Record<string, string | number | boolean>;
}

export interface DesignScene {
  version: 1;
  room: RoomSpec;
  objects: SceneObject[];
}

export type RoomType = "bathroom" | "kitchen" | "living_room" | "bedroom" | "basement";

export const ROOM_TYPES: { value: RoomType; label: string; available: boolean }[] = [
  { value: "bathroom", label: "Bathroom", available: true },
  { value: "kitchen", label: "Kitchen", available: true },
  { value: "living_room", label: "Living room", available: true },
  { value: "bedroom", label: "Bedroom", available: true },
  { value: "basement", label: "Basement", available: true },
];

export const FINISH_COLORS: Record<FinishKey, string> = {
  matte_black: "#1b1b1b",
  brushed_gold: "#b8955a",
  polished_chrome: "#d8dadc",
  brushed_nickel: "#a9a9a6",
  oil_rubbed_bronze: "#4a3628",
};

/** Size constraints per kind: [min, max] for width, height, depth. */
export const SIZE_LIMITS: Record<ObjectKind, [[number, number], [number, number], [number, number]]> = {
  vanity_single: [[0.6, 1.2], [0.75, 0.95], [0.45, 0.6]],
  vanity_double: [[1.2, 1.9], [0.75, 0.95], [0.5, 0.6]],
  vanity_floating: [[0.6, 1.8], [0.4, 0.6], [0.45, 0.55]],
  tub_freestanding: [[1.4, 1.9], [0.55, 0.7], [0.7, 0.9]],
  tub_builtin: [[1.5, 1.85], [0.5, 0.6], [0.75, 0.9]],
  shower_walkin: [[0.9, 1.8], [2.0, 2.2], [0.9, 1.5]],
  toilet: [[0.36, 0.42], [0.72, 0.8], [0.62, 0.72]],
  mirror: [[0.5, 1.8], [0.6, 1.1], [0.02, 0.05]],
  pendant: [[0.15, 0.4], [0.2, 0.5], [0.15, 0.4]],
  towel_rack: [[0.4, 0.9], [0.05, 0.6], [0.05, 0.12]],
  shelf: [[0.3, 1.2], [0.03, 0.05], [0.15, 0.3]],
  plant: [[0.2, 0.5], [0.4, 1.4], [0.2, 0.5]],
  cabinet_base: [[0.23, 3.6], [0.86, 0.97], [0.3, 0.7]],
  cabinet_sink: [[0.6, 1.22], [0.86, 0.97], [0.55, 0.7]],
  cabinet_wall: [[0.23, 3.6], [0.3, 1.07], [0.3, 0.4]],
  cabinet_tall: [[0.38, 1.22], [2.0, 2.45], [0.55, 0.7]],
  island: [[0.9, 3.6], [0.86, 1.07], [0.6, 1.4]],
  range: [[0.76, 1.52], [0.9, 0.97], [0.6, 0.72]],
  cooktop_wall_oven: [[0.76, 0.91], [2.0, 2.3], [0.6, 0.7]],
  fridge: [[0.6, 1.22], [1.7, 2.15], [0.6, 0.86]],
  dishwasher: [[0.45, 0.61], [0.86, 0.9], [0.58, 0.65]],
  range_hood: [[0.76, 1.52], [0.25, 0.9], [0.45, 0.6]],
  builtin_shelves: [[0.6, 4], [0.9, 2.7], [0.25, 0.5]],
  media_wall: [[1.5, 5], [1.5, 2.7], [0.35, 0.6]],
  fireplace: [[0.9, 2.4], [0.9, 2.7], [0.3, 0.6]],
  closet_system: [[0.9, 4], [2.0, 2.7], [0.5, 0.7]],
  wet_bar: [[1.2, 3.6], [0.86, 2.3], [0.55, 0.7]],
  recessed_light: [[0.1, 0.2], [0.02, 0.05], [0.1, 0.2]],
  sofa: [[1.5, 3.2], [0.7, 0.95], [0.8, 1.1]],
  armchair: [[0.7, 1.0], [0.7, 1.0], [0.7, 1.0]],
  coffee_table: [[0.6, 1.5], [0.35, 0.5], [0.45, 1.0]],
  dining_table: [[0.9, 3.0], [0.72, 0.78], [0.8, 1.2]],
  bed: [[0.99, 2.0], [0.9, 1.3], [1.9, 2.2]],
  nightstand: [[0.4, 0.7], [0.5, 0.7], [0.35, 0.5]],
  dresser: [[0.8, 1.9], [0.75, 1.3], [0.45, 0.55]],
  desk: [[0.9, 2.0], [0.73, 0.78], [0.5, 0.8]],
  tv: [[0.8, 2.1], [0.45, 1.2], [0.03, 0.08]],
  rug: [[1.2, 4.0], [0.01, 0.02], [1.5, 5.0]],
};

/** Furniture and decor: shown for scale and staging, never priced. */
export const DECOR_KINDS: ObjectKind[] = ["plant", "sofa", "armchair", "coffee_table", "dining_table", "bed", "nightstand", "dresser", "desk", "tv", "rug"];
