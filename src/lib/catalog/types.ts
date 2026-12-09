import type { FinishKey, ObjectKind, SurfaceMaterialKey } from "@/lib/design/types";

/**
 * Product catalog: real products Model Corp. sells, entered by the owner.
 * Prices are only shown with the date they were checked and their source.
 * Nothing here is seeded or invented.
 */

export const CATEGORIES = [
  "fixture", "tile", "flooring", "cabinet", "countertop", "plumbing", "lighting", "glass", "accessory",
  "smart_control", "smart_lighting", "smart_security", "smart_climate", "smart_water", "window_treatment", "energy", "networking",
  "other",
] as const;
export type CatalogCategory = (typeof CATEGORIES)[number];
export const CATEGORY_LABEL: Record<CatalogCategory, string> = {
  fixture: "Fixtures (tubs, showers, toilets)",
  tile: "Tile",
  flooring: "Flooring",
  cabinet: "Vanities & cabinets",
  countertop: "Countertops",
  plumbing: "Faucets & plumbing",
  lighting: "Lighting & mirrors",
  glass: "Shower glass",
  accessory: "Accessories",
  smart_control: "Smart home: control panels & hubs",
  smart_lighting: "Smart home: lighting",
  smart_security: "Smart home: security & access",
  smart_climate: "Smart home: climate & comfort",
  smart_water: "Smart home: water protection",
  window_treatment: "Window treatments",
  energy: "Energy & electrical panels",
  networking: "Networking",
  other: "Other",
};

export const UNITS = ["each", "sqft", "linear_ft", "box"] as const;
export type PriceUnit = (typeof UNITS)[number];
export const UNIT_LABEL: Record<PriceUnit, string> = { each: "each", sqft: "per sq ft", linear_ft: "per linear ft", box: "per box" };
export const UNIT_SHORT: Record<PriceUnit, string> = { each: "ea", sqft: "/sq ft", linear_ft: "/lf", box: "/box" };

export const PRICE_SOURCES = ["website", "quote", "price_list", "invoice", "other"] as const;
export type PriceSource = (typeof PRICE_SOURCES)[number];
export const SOURCE_LABEL: Record<PriceSource, string> = { website: "Supplier website", quote: "Supplier quote", price_list: "Price list", invoice: "Invoice", other: "Other" };

/** 3D studio fixtures a product can stand in for. */
export const STUDIO_KINDS: { k: ObjectKind; l: string }[] = [
  { k: "vanity_floating", l: "Floating vanity" },
  { k: "vanity_single", l: "Vanity (single)" },
  { k: "vanity_double", l: "Vanity (double)" },
  { k: "tub_freestanding", l: "Freestanding tub" },
  { k: "tub_builtin", l: "Alcove tub" },
  { k: "shower_walkin", l: "Walk-in shower" },
  { k: "toilet", l: "Toilet" },
  { k: "mirror", l: "Mirror" },
  { k: "pendant", l: "Pendant light" },
  { k: "towel_rack", l: "Towel warmer / rack" },
  { k: "shelf", l: "Shelf" },
  { k: "cabinet_base", l: "Base cabinet" },
  { k: "cabinet_sink", l: "Sink base cabinet" },
  { k: "cabinet_wall", l: "Wall cabinet" },
  { k: "cabinet_tall", l: "Tall / pantry cabinet" },
  { k: "island", l: "Island" },
  { k: "range", l: "Range" },
  { k: "cooktop_wall_oven", l: "Wall oven" },
  { k: "fridge", l: "Refrigerator" },
  { k: "dishwasher", l: "Dishwasher" },
  { k: "range_hood", l: "Range hood" },
  { k: "builtin_shelves", l: "Built-in bookcase" },
  { k: "media_wall", l: "Media wall" },
  { k: "fireplace", l: "Fireplace" },
  { k: "closet_system", l: "Closet system" },
  { k: "wet_bar", l: "Wet bar" },
  { k: "recessed_light", l: "Recessed light" },
];

/** 3D studio surfaces a product can stand in for (floor and wet wall). */
export const SURFACES: { k: SurfaceMaterialKey; l: string }[] = [
  { k: "porcelain_tile", l: "Porcelain tile" },
  { k: "ceramic_tile", l: "Ceramic tile" },
  { k: "subway_tile", l: "Subway tile" },
  { k: "marble", l: "Marble" },
  { k: "natural_stone", l: "Natural stone" },
  { k: "hardwood", l: "Wood flooring" },
  { k: "luxury_vinyl", l: "Luxury vinyl" },
  { k: "concrete", l: "Microcement" },
  { k: "wallpaper", l: "Wallpaper" },
  { k: "paint", l: "Paint" },
];

export const FINISH_OPTIONS: { k: FinishKey; l: string }[] = [
  { k: "polished_chrome", l: "Polished chrome" },
  { k: "brushed_nickel", l: "Brushed nickel" },
  { k: "matte_black", l: "Matte black" },
  { k: "brushed_gold", l: "Brushed gold" },
  { k: "oil_rubbed_bronze", l: "Oil-rubbed bronze" },
];

export interface SupplierRow {
  id: string;
  name: string;
  website: string | null;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  account_number: string | null;
  notes: string | null;
  active: boolean;
}

export interface ProductRow {
  id: string;
  supplier_id: string | null;
  sku: string | null;
  name: string;
  category: CatalogCategory;
  manufacturer: string | null;
  description: string | null;
  price_cents: number | null;
  price_unit: PriceUnit | null;
  price_checked_at: string | null;
  price_source: PriceSource | null;
  coverage_sqft: number | null;
  width_m: number | null;
  height_m: number | null;
  depth_m: number | null;
  finish_key: FinishKey | null;
  studio_kind: ObjectKind | null;
  surface_material: SurfaceMaterialKey | null;
  image_url: string | null;
  product_url: string | null;
  lead_time_days: number | null;
  active: boolean;
  updated_at: string;
  service_category?: string | null;
  protocols?: string[] | null;
  ecosystems?: string[] | null;
  install_cost_cents?: number | null;
  warranty_months?: number | null;
  licensed_trade?: string | null;
  manual_url?: string | null;
  compatibility_notes?: string | null;
}

/** The part of a product the studio and the estimate need. */
export type StudioProduct = Pick<
  ProductRow,
  "id" | "name" | "manufacturer" | "sku" | "price_cents" | "price_unit" | "price_checked_at" | "coverage_sqft" | "width_m" | "height_m" | "depth_m" | "finish_key" | "studio_kind" | "surface_material" | "image_url" | "product_url"
>;
export const STUDIO_PRODUCT_COLUMNS = "id, name, manufacturer, sku, price_cents, price_unit, price_checked_at, coverage_sqft, width_m, height_m, depth_m, finish_key, studio_kind, surface_material, image_url, product_url";

/** PostgREST returns numeric columns as strings; normalize. */
export function normalizeProduct<T extends Partial<ProductRow>>(p: T): T {
  const num = (v: unknown) => (v == null || v === "" ? null : Number(v));
  return { ...p, price_cents: num(p.price_cents), coverage_sqft: num(p.coverage_sqft), width_m: num(p.width_m), height_m: num(p.height_m), depth_m: num(p.depth_m), lead_time_days: num(p.lead_time_days), install_cost_cents: num(p.install_cost_cents), warranty_months: num(p.warranty_months) } as T;
}

/** Prices older than this are flagged for re-checking. */
export const STALE_DAYS = 90;
export const priceAgeDays = (iso: string | null, now = Date.now()) => (iso ? Math.floor((now - new Date(iso).getTime()) / 864e5) : null);
export const isStale = (iso: string | null, now = Date.now()) => (priceAgeDays(iso, now) ?? 0) > STALE_DAYS;
export const checkedLabel = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "");

export function priceLabel(p: Pick<ProductRow, "price_cents" | "price_unit">) {
  if (p.price_cents == null || !p.price_unit) return null;
  const v = (p.price_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: p.price_cents % 100 ? 2 : 0 });
  return `${v} ${UNIT_SHORT[p.price_unit]}`;
}

/** 0.9144 → 36″ (inches, one decimal when needed). */
export const inches = (m: number | null) => (m == null ? null : `${Math.round((m / 0.0254) * 10) / 10}″`);
export const dimsLabel = (p: Pick<ProductRow, "width_m" | "height_m" | "depth_m">) => {
  const d = [p.width_m, p.depth_m, p.height_m].map(inches);
  return d.some(Boolean) ? `${d[0] ?? "?"} W × ${d[1] ?? "?"} D × ${d[2] ?? "?"} H` : null;
};
