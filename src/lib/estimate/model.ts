/**
 * Preliminary remodeling cost model.
 *
 * IMPORTANT: The default rates below are PLANNING ASSUMPTIONS used until an
 * administrator configures regional pricing (`regional_pricing` table) or a
 * contractor enters their own labor and material rates. They are not quotes
 * and are not sourced from any supplier. Every estimate produced by this
 * module is marked preliminary until verified by a contractor.
 */

export type Tier = "budget" | "standard" | "premium";

export interface RateTable {
  /** Region label, e.g. "Default planning rates". */
  label: string;
  /** Material allowance per sq ft of floor, by tier. */
  floorMaterialPerSqft: Record<Tier, number>;
  /** Material allowance per sq ft of wall tile, by tier. */
  wallTilePerSqft: Record<Tier, number>;
  /** Tile installation labor per sq ft. */
  tileLaborPerSqft: number;
  /** Fixture allowances (material only), by tier. */
  vanity: Record<Tier, number>;
  vanityDoubleMultiplier: number;
  showerOrTub: Record<Tier, number>;
  toilet: Record<Tier, number>;
  lightingAndMirror: Record<Tier, number>;
  /** Labor & trades (lump sums). */
  demolitionPerSqft: number;
  disposalFlat: number;
  plumbingRoughInFlat: number;
  plumbingRelocationFlat: number;
  electricalFlat: number;
  heatedFloorPerSqft: number;
  fixtureInstallFlat: number;
  /** Fraction added for overhead, permits allowance, and contingency. */
  contingencyPct: number;
}

export const DEFAULT_RATES: RateTable = {
  label: "Default planning rates (unconfigured region)",
  floorMaterialPerSqft: { budget: 4, standard: 9, premium: 22 },
  wallTilePerSqft: { budget: 4, standard: 10, premium: 26 },
  tileLaborPerSqft: 14,
  vanity: { budget: 450, standard: 1400, premium: 3800 },
  vanityDoubleMultiplier: 1.7,
  showerOrTub: { budget: 900, standard: 3200, premium: 8500 },
  toilet: { budget: 250, standard: 550, premium: 1400 },
  lightingAndMirror: { budget: 300, standard: 900, premium: 2400 },
  demolitionPerSqft: 7,
  disposalFlat: 650,
  plumbingRoughInFlat: 1800,
  plumbingRelocationFlat: 3200,
  electricalFlat: 1200,
  heatedFloorPerSqft: 18,
  fixtureInstallFlat: 1500,
  contingencyPct: 0.12,
};

export interface BathroomInputs {
  floorSqft: number;
  /** Tiled wall area in sq ft. If omitted, derived from floor area. */
  wallTileSqft?: number;
  tier: Tier;
  doubleVanity: boolean;
  relocatePlumbing: boolean;
  heatedFloor: boolean;
  fullHeightTile: boolean;
}

export interface LineItem {
  key: string;
  label: string;
  category: "demolition" | "materials" | "fixtures" | "labor" | "plumbing" | "electrical" | "other";
  amount: number;
  basis: string;
}

export interface Estimate {
  items: LineItem[];
  subtotal: number;
  contingency: number;
  total: number;
  /** Range shown to customers: ±15% around total. */
  low: number;
  high: number;
  status: "preliminary";
  rates: string;
}

const round = (n: number) => Math.round(n / 10) * 10;

export function estimateBathroom(i: BathroomInputs, r: RateTable = DEFAULT_RATES): Estimate {
  const perimeterFt = 4 * Math.sqrt(i.floorSqft);
  const wallTile = i.wallTileSqft ?? perimeterFt * (i.fullHeightTile ? 8 : 4) * 0.55;
  const items: LineItem[] = [
    { key: "demo", label: "Demolition", category: "demolition", amount: i.floorSqft * r.demolitionPerSqft, basis: `${i.floorSqft} sq ft × $${r.demolitionPerSqft}` },
    { key: "disposal", label: "Debris disposal", category: "demolition", amount: r.disposalFlat, basis: "flat" },
    { key: "floor", label: "Flooring material", category: "materials", amount: i.floorSqft * 1.1 * r.floorMaterialPerSqft[i.tier], basis: `${i.floorSqft} sq ft + 10% waste` },
    { key: "walltile", label: "Wall tile material", category: "materials", amount: wallTile * 1.1 * r.wallTilePerSqft[i.tier], basis: `${Math.round(wallTile)} sq ft + 10% waste` },
    { key: "tilelabor", label: "Tile installation", category: "labor", amount: (i.floorSqft + wallTile) * r.tileLaborPerSqft, basis: `${Math.round(i.floorSqft + wallTile)} sq ft × $${r.tileLaborPerSqft}` },
    { key: "vanity", label: i.doubleVanity ? "Double vanity + top" : "Vanity + top", category: "fixtures", amount: r.vanity[i.tier] * (i.doubleVanity ? r.vanityDoubleMultiplier : 1), basis: `${i.tier} allowance` },
    { key: "shower", label: "Shower / tub", category: "fixtures", amount: r.showerOrTub[i.tier], basis: `${i.tier} allowance` },
    { key: "toilet", label: "Toilet", category: "fixtures", amount: r.toilet[i.tier], basis: `${i.tier} allowance` },
    { key: "lighting", label: "Lighting & mirror", category: "fixtures", amount: r.lightingAndMirror[i.tier], basis: `${i.tier} allowance` },
    { key: "install", label: "Fixture installation", category: "labor", amount: r.fixtureInstallFlat, basis: "flat" },
    { key: "plumbing", label: "Plumbing rough-in", category: "plumbing", amount: r.plumbingRoughInFlat, basis: "flat" },
    { key: "electrical", label: "Electrical", category: "electrical", amount: r.electricalFlat, basis: "flat" },
  ];
  if (i.relocatePlumbing) items.push({ key: "relocate", label: "Plumbing relocation", category: "plumbing", amount: r.plumbingRelocationFlat, basis: "flat; requires on-site verification" });
  if (i.heatedFloor) items.push({ key: "heat", label: "Heated floor system", category: "electrical", amount: i.floorSqft * r.heatedFloorPerSqft, basis: `${i.floorSqft} sq ft × $${r.heatedFloorPerSqft}` });

  for (const it of items) it.amount = round(it.amount);
  const subtotal = items.reduce((a, b) => a + b.amount, 0);
  const contingency = round(subtotal * r.contingencyPct);
  const total = subtotal + contingency;
  return { items, subtotal, contingency, total, low: round(total * 0.85), high: round(total * 1.15), status: "preliminary", rates: r.label };
}

export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
