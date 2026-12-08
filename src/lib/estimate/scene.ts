/**
 * Quantity takeoff and preliminary cost, derived directly from a DesignScene.
 *
 * Quantities (areas, tile counts, boxes, linear feet) are computed from the
 * scene geometry, so they change as the design changes. Prices are PLANNING
 * ALLOWANCES — typical installed-cost assumptions used before a contractor or
 * regional rate table replaces them. They are not quotes and not supplier
 * prices. Every result is marked preliminary.
 */
import { DECOR_KINDS, type DesignScene, type FinishKey, type SceneObject, type SurfaceMaterialKey, type SurfaceSpec } from "@/lib/design/types";
import { checkedLabel, isStale, type StudioProduct } from "@/lib/catalog/types";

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
  /** Linear feet of cabinetry (kitchens, built-ins). */
  cabinetLf?: number;
  /** Countertop area. */
  counterSqft?: number;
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
  /** Lines priced from the catalog, and how many of those prices need re-checking. */
  catalog: { priced: number; stale: number };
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

/** Bathroom fixture allowances (material, mid-grade), in dollars. Editable in the rate card. */
export const FIXTURE_ALLOW = {
  vanityFloatingDouble: 2400,
  vanityFloatingSingle: 1100,
  vanityDouble: 2000,
  vanitySingle: 900,
  faucetTrim: 320,
  tubFreestanding: 2800,
  tubFreestandingTrim: 900,
  tubBuiltin: 1100,
  tubBuiltinTrim: 450,
  showerPan: 1200,
  showerGlassLarge: 2400,
  showerGlass: 1800,
  showerTrim: 750,
  toiletWallHung: 1300,
  toiletTrim: 120,
  mirrorLarge: 650,
  mirror: 450,
  pendantWet: 380,
  towelWarmer: 520,
  shelf: 160,
};

/** Fixture allowances (material) keyed by object kind and size. */
function fixtureAllowance(o: SceneObject): { label: string; amount: number; trim: number } | null {
  const [w] = o.size;
  const F = FIXTURE_ALLOW;
  switch (o.kind) {
    case "vanity_floating":
      return w >= 1.2 ? { label: "Double floating vanity, stone top", amount: F.vanityFloatingDouble, trim: 2 * F.faucetTrim } : { label: "Single floating vanity, stone top", amount: F.vanityFloatingSingle, trim: F.faucetTrim };
    case "vanity_double":
      return { label: "Double floor-standing vanity, stone top", amount: F.vanityDouble, trim: 2 * F.faucetTrim };
    case "vanity_single":
      return { label: "Single floor-standing vanity", amount: F.vanitySingle, trim: F.faucetTrim };
    case "tub_freestanding":
      return { label: "Freestanding soaking tub", amount: F.tubFreestanding, trim: F.tubFreestandingTrim };
    case "tub_builtin":
      return { label: "Built-in alcove tub", amount: F.tubBuiltin, trim: F.tubBuiltinTrim };
    case "shower_walkin": {
      const large = w * o.size[2] >= 1.6;
      return { label: large ? "Walk-in shower, large glass enclosure" : "Walk-in shower, glass panel", amount: F.showerPan + (large ? F.showerGlassLarge : F.showerGlass), trim: F.showerTrim };
    }
    case "toilet":
      return { label: "Wall-hung toilet with in-wall carrier", amount: F.toiletWallHung, trim: F.toiletTrim };
    case "mirror":
      return { label: "Backlit mirror", amount: w >= 1.2 ? F.mirrorLarge : F.mirror, trim: 0 };
    case "pendant":
      return { label: "Pendant light (wet-rated)", amount: F.pendantWet, trim: 0 };
    case "towel_rack":
      return { label: "Heated towel warmer", amount: F.towelWarmer, trim: 0 };
    case "shelf":
      return { label: "Floating shelf", amount: F.shelf, trim: 0 };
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
  /** Catalog products referenced by the scene (productId → product). */
  products?: Record<string, StudioProduct>;
  /** For price-age checks (defaults to now). */
  now?: number;
  /** Owner's rate card overrides ("table.key" → number); built-in planning rates otherwise. */
  rates?: Record<string, number> | null;
}

/** " (Brand Code Name)" when the walls use a named brand color. */
const paintNote = (w: { paint?: { brand: string | null; code: string | null; name: string } | null }) => (w.paint ? ` (${[w.paint.brand, w.paint.code, w.paint.name].filter(Boolean).join(" ")})` : "");

const usd0 = (n: number) => `$${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** A product price usable for this line, or null (missing, unpriced or wrong unit). */
function catalogPrice(products: SceneEstimateOptions["products"], id: string | null | undefined, units: string[]) {
  const p = id ? products?.[id] : undefined;
  if (!p || p.price_cents == null || !p.price_unit || !units.includes(p.price_unit)) return { product: p ?? null, price: null };
  if (p.price_unit === "box" && !(Number(p.coverage_sqft) > 0)) return { product: p, price: null };
  return { product: p, price: p.price_cents / 100 };
}

const dated = (p: StudioProduct, now: number) => `catalog price, checked ${checkedLabel(p.price_checked_at)}${isStale(p.price_checked_at, now) ? " · re-check, over 90 days old" : ""}`;

/** Surface material cost from a catalog product (sq ft or box price), else null. */
function surfaceFromCatalog(spec: SurfaceSpec, sqft: number, opts: SceneEstimateOptions, now: number) {
  const { product, price } = catalogPrice(opts.products, spec.productId, ["sqft", "box"]);
  if (!product || price == null) return { product, line: null };
  const need = sqft * 1.1;
  if (product.price_unit === "box") {
    const boxes = Math.ceil(need / Number(product.coverage_sqft));
    return { product, line: { amount: boxes * price, basis: `${sq(sqft)} + 10% · ${boxes} boxes @ ${usd0(price)}/box · ${dated(product, now)}` } };
  }
  return { product, line: { amount: need * price, basis: `${sq(sqft)} + 10% @ ${usd0(price)}/sq ft · ${dated(product, now)}` } };
}

export function estimateFromScene(scene: DesignScene, opts: SceneEstimateOptions = {}): SceneEstimate {
  applyRates(opts.rates);
  if (scene.room.type !== "bathroom") return estimateRoom(scene, opts);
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

  const now = opts.now ?? Date.now();
  const catalog = { priced: 0, stale: 0 };
  const countCatalog = (p: StudioProduct) => {
    catalog.priced++;
    if (isStale(p.price_checked_at, now)) catalog.stale++;
  };
  const lines: SceneLine[] = [];
  const floorCat = surfaceFromCatalog(room.floor, floorSqft, opts, now);
  const floorRate = SURFACE_ALLOWANCE[room.floor.material] ?? 6;
  if (floorCat.line && floorCat.product) countCatalog(floorCat.product);
  lines.push({
    id: "floor",
    category: "Surfaces",
    label: `Floor finish · ${floorCat.product?.name ?? label(room.floor.material)}`,
    basis: floorCat.line
      ? floorCat.line.basis
      : `${sq(floorSqft)}${floorTile.boxes ? ` · ${floorTile.tiles} tiles · ${floorTile.boxes} boxes` : ""} @ $${floorRate}/sq ft${floorCat.product ? " · planning allowance (product has no usable price)" : ""}`,
    amount: floorCat.line ? floorCat.line.amount : floorSqft * 1.1 * floorRate,
  });
  const zellige = opts.wetWallName?.toLowerCase().includes("zellige");
  const wallRate = zellige ? 28 : WALL_ALLOWANCE[accent.material] ?? SURFACE_ALLOWANCE[accent.material] ?? 8;
  const wallCat = surfaceFromCatalog(accent, wetWallTileSqft, opts, now);
  if (wallCat.line && wallCat.product) countCatalog(wallCat.product);
  lines.push({
    id: "wetwall",
    category: "Surfaces",
    label: `Wet-wall cladding · ${wallCat.product?.name ?? opts.wetWallName ?? label(accent.material)}`,
    basis: wallCat.line
      ? wallCat.line.basis
      : `${sq(wetWallTileSqft)}${wallTile.tiles ? ` · ${wallTile.tiles} tiles` : ""} @ $${wallRate}/sq ft${wallCat.product ? " · planning allowance (product has no usable price)" : ""}`,
    amount: wallCat.line ? wallCat.line.amount : wetWallTileSqft * 1.1 * wallRate,
  });
  lines.push({
    id: "paint",
    category: "Surfaces",
    label: `Paint · walls and ceiling${paintNote(scene.room.walls)}`,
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
    const { product, price } = catalogPrice(opts.products, o.productId, ["each"]);
    const trimNote = trim ? ` + ${finishName(o.finish)} trim allowance $${trim.toLocaleString()}` : "";
    if (product && price != null) {
      countCatalog(product);
      lines.push({ id: `fx-${o.id}`, category: "Fixtures", label: product.name, basis: `${usd0(price)} ${dated(product, now)}${trimNote}`, amount: price + trim });
    } else {
      lines.push({
        id: `fx-${o.id}`,
        category: "Fixtures",
        label: product ? product.name : a.label,
        basis: `${trim ? `fixture allowance $${a.amount.toLocaleString()}${trimNote}` : "allowance"}${product ? " · product has no price yet" : ""}`,
        amount: a.amount + trim,
      });
    }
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
    rateBasis: catalog.priced
      ? "Catalog prices (with the date checked) where a product is chosen; planning allowances elsewhere. Labor is a planning allowance until a contractor prices it."
      : "Planning allowances (not quotes). Replaced by catalog products, regional rates or contractor pricing.",
    catalog,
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

/** Every catalog product id a scene refers to (fixtures, floor, wet wall). */
export function sceneProductIds(scene: DesignScene): string[] {
  const ids = [...scene.objects.map((o) => o.productId), scene.room.floor.productId, scene.room.accentWall?.productId, scene.room.walls.productId];
  return [...new Set(ids.filter((x): x is string => typeof x === "string" && x.length > 0))];
}

/** 3.2 → 10' 6" */
export function ftIn(m: number) {
  const totalIn = Math.round(m * 39.3701);
  return `${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
}


/* ───────────────── Kitchens, living spaces, bedrooms, basements ───────────────── */

/** Countertop allowance per sq ft, fabricated and installed. */
export const COUNTER_ALLOWANCE: Record<string, number> = { quartz: 75, granite: 65, marble: 110, soapstone: 90, butcher_block: 55, laminate: 30 };
const COUNTER_NAME: Record<string, string> = { quartz: "Quartz", granite: "Granite", marble: "Marble", soapstone: "Soapstone", butcher_block: "Butcher block", laminate: "Laminate" };

const ROOM_RATES = {
  baseCabLf: 350,
  wallCabLf: 250,
  tallCabLf: 600,
  islandLf: 420,
  cabinetInstallLf: 80,
  builtinShelvesLf: 450,
  mediaWallLf: 500,
  closetLf: 300,
  wetBarLf: 700,
  fireplace: 3800,
  sink: 900,
  apronSink: 1400,
  pendant: 300,
  recessed: 60,
  floorLabor: { porcelain_tile: 14, ceramic_tile: 12, marble: 16, natural_stone: 16, hardwood: 6, luxury_vinyl: 3.5, concrete: 8 } as Partial<Record<SurfaceMaterialKey, number>>,
  backsplashLaborSqft: 18,
  framingInsulDrywallSqft: 9,
  ceilingDrywallSqft: 4,
  openShelvingLf: 120,
  demoSqftLight: 3,
  basementPrepSqft: 1.5,
  disposalSmall: 400,
  wetBarPlumbing: 3500,
  electricalKitchen: 2800,
  electricalBasement: 1800,
  electricalRoom: 600,
  carpentryBase: 600,
  carpentryPerItem: 60,
  range48: 7500,
  range36: 3500,
  range30: 1800,
  wallOven: 4200,
  fridgePanel: 7000,
  fridge: 2400,
  dishwasher: 900,
  hood36: 1100,
  hood30: 800,
};

function applianceAllowance(o: SceneObject): { label: string; amount: number } | null {
  const w = o.size[0];
  const R = ROOM_RATES;
  switch (o.kind) {
    case "range":
      return w > 1.0 ? { label: "Pro range, 48″", amount: R.range48 } : w > 0.85 ? { label: "Range, 36″", amount: R.range36 } : { label: "Range, 30″", amount: R.range30 };
    case "cooktop_wall_oven":
      return { label: "Double wall oven", amount: R.wallOven };
    case "fridge":
      return o.props?.panel ? { label: "Panel-ready built-in refrigerator", amount: R.fridgePanel } : { label: "Refrigerator", amount: R.fridge };
    case "dishwasher":
      return { label: "Dishwasher", amount: R.dishwasher };
    case "range_hood":
      return { label: w > 0.85 ? "Range hood, 36″" : "Range hood, 30″", amount: w > 0.85 ? R.hood36 : R.hood30 };
    default:
      return null;
  }
}

function estimateRoom(scene: DesignScene, opts: SceneEstimateOptions): SceneEstimate {
  const { room, objects } = scene;
  const R = ROOM_RATES;
  const kitchen = room.type === "kitchen";
  const basement = room.type === "basement";
  const now = opts.now ?? Date.now();
  const catalog = { priced: 0, stale: 0 };
  const countCatalog = (p: StudioProduct) => {
    catalog.priced++;
    if (isStale(p.price_checked_at, now)) catalog.stale++;
  };
  const ft = (m: number) => m * M_TO_FT;
  const floorSqft = room.width * room.depth * M2_TO_SQFT;
  const perimeterFt = 2 * (room.width + room.depth) * M_TO_FT;
  const ceilingFt = room.height * M_TO_FT;
  const totalWallSqft = 2 * (room.width + room.depth) * room.height * M2_TO_SQFT;
  const openingsSqft = (0.9 * 2.03 + 0.7 * 0.85) * M2_TO_SQFT;

  // Counter run: base cabinets, sinks and dishwashers (and wet bars); islands counted separately.
  const runs = objects.filter((o) => ["cabinet_base", "cabinet_sink", "dishwasher"].includes(o.kind));
  const islands = objects.filter((o) => o.kind === "island");
  const bars = objects.filter((o) => o.kind === "wet_bar");
  const counterM2 = [...runs, ...bars].reduce((a, o) => a + o.size[0] * (o.size[2] + 0.025), 0) + islands.reduce((a, o) => a + (o.size[0] + 0.05) * (o.size[2] + 0.03), 0);
  const counterSqft = counterM2 * M2_TO_SQFT;
  const counterKey = String(objects.find((o) => ["cabinet_base", "cabinet_sink", "island", "wet_bar"].includes(o.kind))?.props?.counter ?? "quartz");

  // Accent surface: kitchen backsplash behind the counter run; elsewhere one full wall, if it isn't plain paint.
  const accent = room.accentWall ?? room.walls;
  const runLen = [...runs, ...objects.filter((o) => o.kind === "range")].reduce((a, o) => a + o.size[0], 0);
  const accentSqft = kitchen ? runLen * 0.46 * M2_TO_SQFT : accent.material === "paint" ? 0 : room.width * room.height * M2_TO_SQFT;
  const builtinWallM2 = objects.filter((o) => ["builtin_shelves", "media_wall", "closet_system", "wet_bar", "cabinet_tall", "cooktop_wall_oven", "fridge"].includes(o.kind)).reduce((a, o) => a + o.size[0] * Math.min(o.size[1], room.height), 0);
  const paintSqft = Math.max(0, totalWallSqft - accentSqft - openingsSqft - builtinWallM2 * M2_TO_SQFT - (kitchen ? runLen * room.height * 0.35 * M2_TO_SQFT : 0)) + floorSqft;
  const baseboardLf = Math.max(0, perimeterFt - 3 - ft(runLen) - objects.filter((o) => ["builtin_shelves", "media_wall", "closet_system", "wet_bar"].includes(o.kind)).reduce((a, o) => a + ft(o.size[0]), 0));
  const floorTile = tileCount(floorSqft, room.floor.tileSize ?? 0.6, room.floor.material);

  const lines: SceneLine[] = [];
  // Floor
  const floorCat = surfaceFromCatalog(room.floor, floorSqft, opts, now);
  const floorRate = SURFACE_ALLOWANCE[room.floor.material] ?? 6;
  if (floorCat.line && floorCat.product) countCatalog(floorCat.product);
  lines.push({
    id: "floor",
    category: "Surfaces",
    label: `Flooring · ${floorCat.product?.name ?? label(room.floor.material)}`,
    basis: floorCat.line ? floorCat.line.basis : `${sq(floorSqft)}${floorTile.boxes ? ` · ${floorTile.boxes} boxes` : ""} + 10% @ $${floorRate}/sq ft`,
    amount: floorCat.line ? floorCat.line.amount : floorSqft * 1.1 * floorRate,
  });
  if (accentSqft > 0) {
    const cat = surfaceFromCatalog(accent, accentSqft, opts, now);
    if (cat.line && cat.product) countCatalog(cat.product);
    const rate = SURFACE_ALLOWANCE[accent.material] ?? 8;
    lines.push({
      id: "accent",
      category: "Surfaces",
      label: `${kitchen ? "Backsplash" : "Accent wall"} · ${cat.product?.name ?? opts.wetWallName ?? label(accent.material)}`,
      basis: cat.line ? cat.line.basis : `${sq(accentSqft)} + 10% @ $${rate}/sq ft`,
      amount: cat.line ? cat.line.amount : accentSqft * 1.1 * rate,
    });
  }
  if (counterSqft > 0) {
    const rate = COUNTER_ALLOWANCE[counterKey] ?? 75;
    lines.push({ id: "counter", category: "Surfaces", label: `Countertops · ${COUNTER_NAME[counterKey] ?? counterKey}`, basis: `${sq(counterSqft)} @ $${rate}/sq ft, fabricated and installed`, amount: counterSqft * rate });
  }
  lines.push({ id: "paint", category: "Surfaces", label: `Paint · walls and ceiling${paintNote(room.walls)}`, basis: `${sq(paintSqft)} @ $${RATES.paintLaborSqft}/sq ft`, amount: paintSqft * RATES.paintLaborSqft });
  if (room.heatedFloor) lines.push({ id: "heat", category: "Surfaces", label: "Radiant floor heat + thermostat", basis: `${sq(floorSqft)} @ $${RATES.heatedFloorSqft}/sq ft`, amount: floorSqft * RATES.heatedFloorSqft });
  if (baseboardLf > 0) lines.push({ id: "base", category: "Surfaces", label: "Baseboard and trim", basis: `${Math.round(baseboardLf)} lf @ $${RATES.baseboardLf}/lf`, amount: baseboardLf * RATES.baseboardLf });

  // Cabinets, built-ins, appliances and lighting
  let cabinetLf = 0;
  let wet = 0;
  let lights = 0;
  let fixtures = 0;
  const lf = (o: SceneObject) => ft(o.size[0]);
  for (const o of objects) {
    if (DECOR_KINDS.includes(o.kind)) continue;
    let a: { label: string; amount: number; basis: string } | null = null;
    switch (o.kind) {
      case "cabinet_base":
      case "cabinet_sink":
        cabinetLf += lf(o);
        a = { label: o.kind === "cabinet_sink" ? "Sink base cabinet" : "Base cabinet", amount: lf(o) * R.baseCabLf, basis: `${lf(o).toFixed(1)} lf @ $${R.baseCabLf}/lf` };
        break;
      case "cabinet_wall":
        cabinetLf += lf(o);
        a = { label: o.props?.open ? "Open shelving" : o.props?.glass ? "Glass-front wall cabinet" : "Wall cabinet", amount: lf(o) * (o.props?.open ? R.openShelvingLf : R.wallCabLf), basis: `${lf(o).toFixed(1)} lf @ $${o.props?.open ? R.openShelvingLf : R.wallCabLf}/lf` };
        break;
      case "cabinet_tall":
        cabinetLf += lf(o);
        a = { label: "Tall pantry cabinet", amount: lf(o) * R.tallCabLf, basis: `${lf(o).toFixed(1)} lf @ $${R.tallCabLf}/lf` };
        break;
      case "island":
        cabinetLf += lf(o);
        a = { label: o.props?.seating === false ? "Island cabinetry" : "Island cabinetry with seating overhang", amount: lf(o) * R.islandLf, basis: `${lf(o).toFixed(1)} lf @ $${R.islandLf}/lf` };
        break;
      case "builtin_shelves":
        cabinetLf += lf(o);
        a = { label: "Built-in bookcase", amount: lf(o) * R.builtinShelvesLf, basis: `${lf(o).toFixed(1)} lf @ $${R.builtinShelvesLf}/lf` };
        break;
      case "media_wall":
        cabinetLf += lf(o);
        a = { label: "Built-in media wall", amount: lf(o) * R.mediaWallLf, basis: `${lf(o).toFixed(1)} lf @ $${R.mediaWallLf}/lf (TV not included)` };
        break;
      case "closet_system":
        a = { label: "Closet system", amount: lf(o) * R.closetLf, basis: `${lf(o).toFixed(1)} lf @ $${R.closetLf}/lf` };
        break;
      case "wet_bar":
        cabinetLf += lf(o);
        wet++;
        a = { label: "Wet bar cabinetry, sink and faucet", amount: lf(o) * R.wetBarLf + R.sink, basis: `${lf(o).toFixed(1)} lf @ $${R.wetBarLf}/lf + sink allowance $${R.sink}` };
        break;
      case "fireplace":
        a = { label: "Electric fireplace and surround", amount: R.fireplace, basis: "allowance" };
        break;
      case "pendant":
        lights++;
        a = { label: "Pendant light", amount: R.pendant, basis: "allowance" };
        break;
      case "recessed_light":
        lights++;
        a = { label: "Recessed light", amount: R.recessed, basis: "allowance" };
        break;
      default: {
        const ap = applianceAllowance(o);
        if (ap) a = { ...ap, basis: "appliance allowance (or the models you choose)" };
      }
    }
    if (!a) continue;
    fixtures++;
    if (o.kind === "cabinet_sink" || o.kind === "dishwasher") wet++;
    if (o.kind === "fridge") wet += 0.5;
    const { product, price } = catalogPrice(opts.products, o.productId, ["each", "linear_ft"]);
    if (product && price != null) {
      countCatalog(product);
      const amt = product.price_unit === "linear_ft" ? price * lf(o) : price;
      lines.push({ id: `fx-${o.id}`, category: "Fixtures", label: product.name, basis: `${product.price_unit === "linear_ft" ? `${lf(o).toFixed(1)} lf @ ${usd0(price)}/lf` : usd0(price)} ${dated(product, now)}`, amount: amt });
    } else {
      lines.push({ id: `fx-${o.id}`, category: "Fixtures", label: product ? product.name : a.label, basis: `${a.basis}${product ? " · product has no price yet" : ""}`, amount: a.amount });
    }
    if (o.kind === "cabinet_sink") lines.push({ id: `sink-${o.id}`, category: "Fixtures", label: o.props?.apron ? "Farmhouse sink and faucet" : "Sink and faucet", basis: "allowance", amount: o.props?.apron ? R.apronSink : R.sink });
  }

  // Labor and trades
  const floorLabor = R.floorLabor[room.floor.material] ?? 6;
  lines.push({ id: "demo", category: "Labor & trades", label: basement ? "Site prep" : "Demolition", basis: basement ? `${sq(floorSqft)} @ $${R.basementPrepSqft}/sq ft` : `${sq(floorSqft)} @ $${kitchen ? RATES.demolitionSqft : R.demoSqftLight}/sq ft`, amount: floorSqft * (basement ? R.basementPrepSqft : kitchen ? RATES.demolitionSqft : R.demoSqftLight) });
  lines.push({ id: "disposal", category: "Labor & trades", label: "Disposal and dumpster", basis: "flat", amount: kitchen || basement ? RATES.disposal : R.disposalSmall });
  if (basement) {
    const wallSqft = totalWallSqft - openingsSqft;
    lines.push({ id: "frame", category: "Labor & trades", label: "Framing, insulation and drywall · walls", basis: `${sq(wallSqft)} @ $${R.framingInsulDrywallSqft}/sq ft`, amount: wallSqft * R.framingInsulDrywallSqft });
    lines.push({ id: "ceiling", category: "Labor & trades", label: "Drywall ceiling", basis: `${sq(floorSqft)} @ $${R.ceilingDrywallSqft}/sq ft`, amount: floorSqft * R.ceilingDrywallSqft });
  }
  lines.push({ id: "flooring", category: "Labor & trades", label: "Flooring installation", basis: `${sq(floorSqft)} @ $${floorLabor}/sq ft`, amount: floorSqft * floorLabor });
  if (accentSqft > 0 && accent.material !== "paint" && accent.material !== "wallpaper") lines.push({ id: "accentLabor", category: "Labor & trades", label: kitchen ? "Backsplash installation" : "Accent wall installation", basis: `${sq(accentSqft)} @ $${R.backsplashLaborSqft}/sq ft`, amount: accentSqft * R.backsplashLaborSqft });
  if (cabinetLf > 0) lines.push({ id: "cabinstall", category: "Labor & trades", label: "Cabinet and built-in installation", basis: `${cabinetLf.toFixed(1)} lf @ $${R.cabinetInstallLf}/lf`, amount: cabinetLf * R.cabinetInstallLf });
  if (wet > 0) {
    const base = kitchen ? RATES.plumbing : R.wetBarPlumbing;
    lines.push({ id: "plumb", category: "Labor & trades", label: kitchen ? "Plumbing: sink, dishwasher, ice maker" : "Plumbing for the wet bar", basis: `base $${base.toLocaleString()} + ${Math.ceil(wet)} connections${basement ? " · a drain below the sewer line may need a pump, confirmed on site" : ""}`, amount: base + Math.ceil(wet) * RATES.plumbingPerWetFixture });
  }
  const elecBase = kitchen ? R.electricalKitchen : basement ? R.electricalBasement : R.electricalRoom;
  lines.push({ id: "elec", category: "Labor & trades", label: kitchen ? "Electrical: appliance circuits, outlets, lighting" : "Electrical: outlets, switches, lighting", basis: `base $${elecBase.toLocaleString()} + ${lights} lighting points @ $${RATES.electricalPerLight}`, amount: elecBase + lights * RATES.electricalPerLight });
  if (fixtures > 0 && !kitchen) lines.push({ id: "install", category: "Labor & trades", label: "Finish carpentry and installation", basis: `${fixtures} items`, amount: R.carpentryBase + fixtures * R.carpentryPerItem });

  for (const l of lines) l.amount = Math.round(l.amount);
  const subtotal = lines.reduce((s2, l) => s2 + l.amount, 0);
  const contingency = Math.round(subtotal * RATES.contingencyPct);
  const total = subtotal + contingency;
  const byCategory = { Surfaces: 0, Fixtures: 0, "Labor & trades": 0 } as Record<Category, number>;
  for (const l of lines) byCategory[l.category] += l.amount;
  return {
    takeoff: {
      floorSqft,
      perimeterFt,
      ceilingFt,
      wetWallTileSqft: accentSqft,
      paintSqft,
      floorTiles: floorTile.tiles,
      floorBoxes: floorTile.boxes,
      wallTiles: null,
      wallBoxes: null,
      baseboardLf,
      fixtures,
      cabinetLf,
      counterSqft,
    },
    lines,
    subtotal,
    contingency,
    total,
    low: Math.round((total * (1 - RATES.rangePct)) / 100) * 100,
    high: Math.round((total * (1 + RATES.rangePct)) / 100) * 100,
    byCategory,
    rateBasis: catalog.priced
      ? "Catalog prices (with the date checked) where a product is chosen; planning allowances elsewhere. Furniture is staging only and not priced."
      : "Planning allowances (not quotes). Furniture is staging only and not priced. Replaced by catalog products or contractor pricing.",
    catalog,
    status: "preliminary",
  };
}

/* ───────────────── Rate card ───────────────── */

/** Every planning rate the estimator uses, by table. Owner overrides are stored as "table.key" → number. */
const RATE_TABLES = {
  base: RATES as unknown as Record<string, number>,
  room: ROOM_RATES as unknown as Record<string, number>,
  floorLabor: ROOM_RATES.floorLabor as Record<string, number>,
  surface: SURFACE_ALLOWANCE as Record<string, number>,
  counter: COUNTER_ALLOWANCE,
  fixture: FIXTURE_ALLOW as unknown as Record<string, number>,
};
export type RateTable = keyof typeof RATE_TABLES;
const snapshot = (t: Record<string, unknown>) => Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "number")) as Record<string, number>;
/** The built-in planning rates, before any owner override. */
export const DEFAULT_RATES: Record<RateTable, Record<string, number>> = Object.fromEntries(Object.entries(RATE_TABLES).map(([k, t]) => [k, snapshot(t)])) as Record<RateTable, Record<string, number>>;

/**
 * Reset every table to the built-in defaults, then apply owner overrides.
 * The estimator is synchronous, so applying at the start of each estimate is safe.
 */
export function applyRates(overrides: Record<string, number> | null | undefined) {
  for (const [table, defaults] of Object.entries(DEFAULT_RATES)) Object.assign(RATE_TABLES[table as RateTable], defaults);
  if (!overrides) return;
  for (const [k, v] of Object.entries(overrides)) {
    const [table, key] = k.split(".") as [RateTable, string];
    const t = RATE_TABLES[table];
    if (!t || !(key in DEFAULT_RATES[table]) || typeof v !== "number" || !Number.isFinite(v) || v < 0) continue;
    t[key] = v;
  }
}
