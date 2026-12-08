import { z } from "zod";

/** Server-side validation for DesignScene JSON saved from the studio. */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const meters = (min: number, max: number) => z.number().finite().min(min).max(max);

const Surface = z.object({
  material: z.enum(["paint", "ceramic_tile", "porcelain_tile", "subway_tile", "marble", "natural_stone", "luxury_vinyl", "hardwood", "wallpaper", "concrete"]),
  color: hex,
  tileSize: meters(0.05, 1.5).optional(),
  productId: z.string().uuid().nullable().optional(),
  paint: z.object({ brand: z.string().max(60).nullable(), code: z.string().max(40).nullable(), name: z.string().min(1).max(80) }).nullable().optional(),
});

const SceneObjectSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(["vanity_single", "vanity_double", "vanity_floating", "tub_freestanding", "tub_builtin", "shower_walkin", "toilet", "mirror", "pendant", "towel_rack", "shelf", "plant",
    "cabinet_base", "cabinet_sink", "cabinet_wall", "cabinet_tall", "island", "range", "cooktop_wall_oven", "fridge", "dishwasher", "range_hood",
    "builtin_shelves", "media_wall", "fireplace", "closet_system", "wet_bar", "recessed_light",
    "sofa", "armchair", "coffee_table", "dining_table", "bed", "nightstand", "dresser", "desk", "tv", "rug"]),
  label: z.string().trim().min(1).max(120),
  position: z.tuple([meters(-10, 10), meters(0, 4), meters(-10, 10)]),
  rotationY: z.number().finite().min(-50).max(50),
  size: z.tuple([meters(0.01, 4), meters(0.01, 4), meters(0.01, 4)]),
  color: hex,
  finish: z.enum(["matte_black", "brushed_gold", "polished_chrome", "brushed_nickel", "oil_rubbed_bronze"]),
  productId: z.string().uuid().nullable().optional(),
  props: z.record(z.string(), z.union([z.string().max(200), z.number().finite(), z.boolean()])).optional(),
});

export const DesignSceneSchema = z.object({
  version: z.literal(1),
  room: z.object({
    type: z.enum(["bathroom", "kitchen", "living_room", "bedroom", "basement"]),
    width: meters(1, 12),
    depth: meters(1, 12),
    height: meters(1.8, 5),
    floor: Surface,
    walls: Surface,
    accentWall: Surface.optional(),
    heatedFloor: z.boolean().optional(),
  }),
  objects: z.array(SceneObjectSchema).max(80),
});
