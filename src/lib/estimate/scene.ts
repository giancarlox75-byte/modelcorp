/**
 * Quantity takeoff and preliminary cost, derived directly from a DesignScene.
 *
 * Quantities (areas, tile counts, boxes, linear feet) are computed from the
 * scene geometry, so they change as the design changes. Prices are PLANNING
 * ALLOWANCES — typical installed-cost assumptions used before a contractor or
 * regional rate table replaces them. They are not quotes and not supplier
 * prices. Every result is marked preliminary.
 */
import type { DesignScene, FinishKey, SceneObject, SurfaceMaterialKey } from "@/lib/design/types";

const M2_TO_SQFT = 10.7639;
const M_TO_FT = 3.28084;

export type Category = "Surfaces" | "Fixtures" | "Labor & trades";

export interface SceneLine {
  id: string;
  category: Category;
  label: string;
  /** Quantity basis shown to the user, e.g. "84 sq ft · 9 boxes". */
  basis: string;
  amount: number;
}

export interface Takeoff {
  floorSqft: number;
  perimeterFt: number;
  ceilingFt: number;
  wetWallTileSqft: number;
  paintSqft: number;
  floorTiles: number | null;
  floorBoxes: number | null;
  wallTiles: number | null;
  wallBoxes: number | null;
  baseboardLf: number;
  fixtures: number;
}

export interface SceneEstimate {
  takeoff: Takeoff;
  lines: SceneLine[];
  subtotal: number;
  contingency: number;
  total: number;
  low: number;
  high: number;
  byCategory: Record<Category, number>;
  /** Planning-allowance label; replaced by regional rates when configured. */
  rateBasis: string;
  status: "preliminary";
}

/** Material allowance per sq ft, installed material only (labor is separate). */
export const SURFACE_ALLOWANCE: Partial<Record<SurfaceMaterialKey, number>> = {
  porcelain_tile: 6,
  ceramic_tile: 4,
  subway_tile: 8,
  marble: 18,
  natural_stone: 20,
  hardwood: 12,
  concrete: 14,
  luxury_vinyl: 5,
  wallpaper: 4,
  paint: 0.6,
};
/** Wall cladding allowances where they differ from floor use. */
const WALL_ALLOWANCE: Partial<Record<SurfaceMaterialKey, number>> = {
  marble: 45, // book-matched slab
};

const FINISH_MULT: Record<FinishKey, number> = {
  polished_chrome: 1,
  brushed_nickel: 1.1,
  matte_black: 1.15,
  oil_rubbed_bronze: 1.15,
  brushed_gold: 1.3,
};

export const RATES = {
  tileLaborSqft: 14,
  wallTileLaborSqft: 16,
  heatedFloorSqft: 18,
  demolitionSqft: 7,
  disposal: 650,
  plumbing: 2200,
  plumbingPerWetFixture: 350,
  electrical: 1400,
  electricalPerLight: 180,
  fixtureInstall: 1600,
  paintLaborSqft: 2.5,
  baseboardLf: 9,
  waterproofingSqft: 6,
  contingencyPct: 0.12,
  rangePct: 0.15,
};

/** Fixture allowances (material) keyed by object kind and size. */
function fixtureAllowance(o: SceneObject): { label: string; amount: number; trim: number } | null {
  const [w] = o.size;
  switch (o.kind) {
    case "vanity_floating":
      return w >= 1.2 ? { label: "Double floating vanity, stone top", amount: 2400, trim: 2 * 320 } : { label: "Single floating vanity, stone top", amount: 1100, trim: 320 };
    case "vanity_double":
      return { label: "Double floor-standing vanity, stone top", amount: 2000, trim: 2 * 320 };
    case "vanity_single":
      return { label: "Single floor-standing vanity", amount: 900, trim: 320 };
    case "tub_freestanding":
      return { label: "Freestanding soaking tub", amount: 2800, trim: 900 };
    case "tub_builtin":
      return { label: "Built-in alcove tub", amount: 1100, trim: 450 };
    case "shower_walkin": {
      const large = w * o.size[2] >= 1.6;
      return { label: large ? "Walk-in shower, large glass enclosure" : "Walk-in shower, glass panel", amount: 1200 + (large ? 2400 : 1800), trim: 750 };
    }
    case "toilet":
      return { label: "Wall-hung toilet with in-wall carrier", amount: 1300, trim: 120 };
    case "mirror":
      return { label: "Backlit mirror", amount: w >= 1.2 ? 650 : 450, trim: 0 };
    case "pendant":
      return { label: "Pendant light (wet-rated)", amount: 380, trim: 0 };
    case "towel_rack":
      return { label: "Heated towel warmer", amount: 520, trim: 0 };
    case "shelf":
      return { label: "Floating shelf", amount: 160, trim: 0 };
    default:
      return null; // decor is not priced
  }
}

const sq = (n: number) => `${Math.round(n)} sq ft`;

/** Tile pieces and boxes with 10% waste; null for non-modular finishes. */
function tileCount(sqft: number, tileM: number | undefined, material: SurfaceMaterialKey) {
  const modular = ["porcelain_tile", "ceramic_tile", "subway_tile", "marble", "natural_stone"].includes(material);
  if (!modular || !tileM) return { tiles: null, boxes: null };
  const tileSqft = tileM * tileM * M2_TO_SQFT;
  const tiles = Math.ceil((sqft * 1.1) / tileSqft);
  const boxSqft = tileM >= 0.5 ? 15.5 : 10.7; // typical carton coverage
  return { tiles, boxes: Math.ceil((sqft * 1.1) / boxSqft) };
}

export interface SceneEstimateOptions {
  /** Display name of the wet-wall finish; "Zellige" switches to the zellige allowance. */
  wetWallName?: string;
}

export function estimateFromScene(scene: DesignScene, opts: SceneEstimateOptions = {}): SceneEstimate {
  const { room, objects } = scene;
  const floorSqft = room.width * room.depth * M2_TO_SQFT;
  const perimeterFt = 2 * (room.width + room.depth) * M_TO_FT;
  const ceilingFt = room.height * M_TO_FT;

  // Wet wall: the full accent wall plus the shower's back wall where it tiles to the ceiling.
  const accent = room.accentWall ?? room.walls;
  const shower = objects.find((o) => o.kind === "shower_walkin");
  const accentM2 = room.depth * room.height;
  const showerBackM2 = shower ? shower.size[0] * room.height : 0;
  const wetWallTileSqft = (accentM2 + showerBackM2) * M2_TO_SQFT;
  const totalWallSqft = 2 * (room.width + room.depth) * room.height * M2_TO_SQFT;
  const openingsSqft = (0.9 * 2.03 + 0.7 * 0.85) * M2_TO_SQFT; // door + window
  const paintSqft = Math.max(0, totalWallSqft - wetWallTileSqft - openingsSqft) + floorSqft; // walls + ceiling
  const baseboardLf = Math.max(0, perimeterFt - room.depth * M_TO_FT - 3); // tiled wall and door excluded

  const floorTile = tileCount(floorSqft, room.floor.tileSize ?? 0.6, room.floor.material);
  const wallTileSize = accent.material === "subway_tile" ? 0.15 : accent.material === "natural_stone" ? 0.3 : undefined;
  const wallTile = tileCount(wetWallTileSqft, wallTileSize, accent.material);

  const lines: SceneLine[] = [];
  const floorRate = SURFACE_ALLOWANCE[room.floor.material] ?? 6;
  lines.push({
    id: "floor",
    category: "Surfaces",
    label: `Floor finish · ${label(room.floor.material)}`,
    basis: `${sq(floorSqft)}${floorTile.boxes ? ` · ${floorTile.tiles} tiles · ${floorTile.boxes} boxes` : ""} @ $${floorRate}/sq ft`,
    amount: floorSqft * 1.1 * floorRate,
  });
  const zellige = opts.wetWallName?.toLowerCase().includes("zellige");
  const wallRate = zellige ? 28 : WALL_ALLOWANCE[accent.material] ?? SURFACE_ALLOWANCE[accent.material] ?? 8;
  lines.push({
    id: "wetwall",
    category: "Surfaces",
    label: `Wet-wall cladding · ${opts.wetWallName ?? label(accent.material)}`,
    basis: `${sq(wetWallTileSqft)}${wallTile.tiles ? ` · ${wallTile.tiles} tiles` : ""} @ $${wallRate}/sq ft`,
    amount: wetWallTileSqft * 1.1 * wallRate,
  });
  lines.push({
    id: "paint",
    category: "Surfaces",
    label: "Paint · walls and ceiling",
    basis: `${sq(paintSqft)} @ $${RATES.paintLaborSqft}/sq ft`,
    amount: paintSqft * RATES.paintLaborSqft,
  });
  lines.push({
    id: "base",
    category: "Surfaces",
    label: "Baseboard",
    basis: `${Math.round(baseboardLf)} lf @ $${RATES.baseboardLf}/lf`,
    amount: baseboardLf * RATES.baseboardLf,
  });
  if (room.heatedFloor) {
    lines.push({
      id: "heat",
      category: "Surfaces",
      label: "Radiant floor heat + thermostat",
      basis: `${sq(floorSqft)} @ $${RATES.heatedFloorSqft}/sq ft`,
      amount: floorSqft * RATES.heatedFloorSqft,
    });
  }

  let wet = 0;
  let lights = 0;
  let fixtures = 0;
  for (const o of objects) {
    const a = fixtureAllowance(o);
    if (!a) continue;
    fixtures++;
    if (["vanity_floating", "vanity_double", "vanity_single", "tub_freestanding", "tub_builtin", "shower_walkin", "toilet"].includes(o.kind)) wet++;
    if (["pendant", "mirror", "towel_rack"].includes(o.kind)) lights++;
    const trim = Math.round(a.trim * FINISH_MULT[o.finish]);
    lines.push({
      id: `fx-${o.id}`,
      category: "Fixtures",
      label: a.label,
      basis: trim ? `fixture $${a.amount.toLocaleString()} + ${finishName(o.finish)} trim $${trim.toLocaleString()}` : "allowance",
      amount: a.amount + trim,
    });
  }

  const showerSqft = shower ? shower.size[0] * shower.size[2] * M2_TO_SQFT : 0;
  const tileLabor = floorSqft * RATES.tileLaborSqft + wetWallTileSqft * RATES.wallTileLaborSqft;
  lines.push(
    { id: "demo", category: "Labor & trades", label: "Demolition", basis: `${sq(floorSqft)} @ $${RATES.demolitionSqft}/sq ft`, amount: floorSqft * RATES.demolitionSqft },
    { id: "disposal", category: "Labor & trades", label: "Disposal and dumpster", basis: "flat", amount: RATES.disposal },
    {
      id: "waterproof",
      category: "Labor & trades",
      label: "Waterproofing membrane",
      basis: `${sq(showerSqft + wetWallTileSqft * 0.5)} @ $${RATES.waterproofingSqft}/sq ft`,
      amount: (showerSqft + wetWallTileSqft * 0.5) * RATES.waterproofingSqft,
    },
    { id: "tile", category: "Labor & trades", label: "Tile installation", basis: `${sq(floorSqft + wetWallTileSqft)} floor + wall`, amount: tileLabor },
    {
      id: "plumb",
      category: "Labor & trades",
      label: "Plumbing rough-in and trim-out",
      basis: `base $${RATES.plumbing.toLocaleString()} + ${wet} wet fixtures`,
      amount: RATES.plumbing + wet * RATES.plumbingPerWetFixture,
    },
    {
      id: "elec",
      category: "Labor & trades",
      label: "Electrical, lighting and GFCI",
      basis: `base $${RATES.electrical.toLocaleString()} + ${lights} lighting points`,
      amount: RATES.electrical + lights * RATES.electricalPerLight,
    },
    { id: "install", category: "Labor & trades", label: "Fixture installation", basis: `${fixtures} items`, amount: RATES.fixtureInstall + fixtures * 60 }
  );

  for (const l of lines) l.amount = Math.round(l.amount);
  const subtotal = lines.reduce((s, l) => s + l.amount, 0);
  const contingency = Math.round(subtotal * RATES.contingencyPct);
  const total = subtotal + contingency;
  const byCategory = { Surfaces: 0, Fixtures: 0, "Labor & trades": 0 } as Record<Category, number>;
  for (const l of lines) byCategory[l.category] += l.amount;

  return {
    takeoff: {
      floorSqft,
      perimeterFt,
      ceilingFt,
      wetWallTileSqft,
      paintSqft,
      floorTiles: floorTile.tiles,
      floorBoxes: floorTile.boxes,
      wallTiles: wallTile.tiles,
      wallBoxes: wallTile.boxes,
      baseboardLf,
      fixtures,
    },
    lines,
    subtotal,
    contingency,
    total,
    low: Math.round((total * (1 - RATES.rangePct)) / 100) * 100,
    high: Math.round((total * (1 + RATES.rangePct)) / 100) * 100,
    byCategory,
    rateBasis: "Planning allowances (not quotes). Replaced by regional rates or contractor pricing.",
    status: "preliminary",
  };
}

function label(m: SurfaceMaterialKey) {
  return (
    {
      porcelain_tile: "Porcelain tile",
      ceramic_tile: "Ceramic tile",
      subway_tile: "Subway tile",
      marble: "Marble",
      natural_stone: "Natural stone",
      hardwood: "White oak",
      concrete: "Microcement",
      luxury_vinyl: "Luxury vinyl",
      wallpaper: "Wallpaper",
      paint: "Paint",
    } as Record<SurfaceMaterialKey, string>
  )[m];
}

function finishName(f: FinishKey) {
  return { polished_chrome: "chrome", brushed_nickel: "nickel", matte_black: "black", oil_rubbed_bronze: "bronze", brushed_gold: "gold" }[f];
}

/** 3.2 → 10' 6" */
export function ftIn(m: number) {
  const totalIn = Math.round(m * 39.3701);
  return `${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
}
