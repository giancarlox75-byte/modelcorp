/**
 * Home modernization: service categories, SmartLiving vocabulary, equipment
 * compatibility and the Home Intelligence Assessment. Values here mirror the
 * database checks in 0020_modernization.sql.
 */

export interface ServiceCategory {
  key: string;
  label: string;
  description: string | null;
  sort: number;
  active: boolean;
}

/** Fallback labels (the database list is authoritative and admin-editable). */
export const CATEGORY_LABEL: Record<string, string> = {
  remodeling: "Remodeling",
  smart_home: "Smart Home Technology",
  security: "Home Security",
  energy: "Energy Management",
  modernization: "Home Modernization",
  electrical: "Electrical Upgrades",
  hvac: "HVAC & Climate",
  other: "Other Home Improvements",
};
export const categoryLabel = (k: string, list?: { key: string; label: string }[]) => list?.find((c) => c.key === k)?.label ?? CATEGORY_LABEL[k] ?? k;

/** Contractor specialties that usually match a service category (for suggesting who to invite). */
export const CATEGORY_TRADES: Record<string, string[]> = {
  remodeling: ["general", "carpentry", "tile", "flooring", "cabinetry", "drywall", "painting", "plumbing", "electrical"],
  smart_home: ["smart_home", "low_voltage", "networking", "lighting", "electrical"],
  security: ["security", "low_voltage", "smart_home"],
  energy: ["electrical", "solar_battery", "hvac"],
  modernization: ["general", "electrical", "smart_home"],
  electrical: ["electrical"],
  hvac: ["hvac"],
};

export const INQUIRY_LABEL: Record<string, string> = {
  remodel: "Remodeling",
  smartliving: "SmartLiving",
  assessment: "Home Intelligence Assessment",
  general: "General",
};

/** What a homeowner can ask for on a SmartLiving request. */
export const SMART_FEATURES = [
  { k: "control_panel", l: "Wall-mounted control panel" },
  { k: "lighting", l: "Smart lighting" },
  { k: "security", l: "Locks, doorbell & cameras" },
  { k: "climate", l: "Thermostat & climate" },
  { k: "water", l: "Water leak protection" },
  { k: "shades", l: "Automated window treatments" },
  { k: "energy", l: "Energy monitoring & panels" },
  { k: "entertainment", l: "Entertainment" },
  { k: "networking", l: "Wi-Fi & networking" },
] as const;
export const SMART_FEATURE_LABEL: Record<string, string> = Object.fromEntries(SMART_FEATURES.map((f) => [f.k, f.l]));

export const ECOSYSTEMS = [
  { k: "apple_home", l: "Apple Home" },
  { k: "google_home", l: "Google Home" },
  { k: "alexa", l: "Amazon Alexa" },
  { k: "smartthings", l: "Samsung SmartThings" },
  { k: "home_assistant", l: "Home Assistant" },
] as const;
export const ECOSYSTEM_LABEL: Record<string, string> = { ...Object.fromEntries(ECOSYSTEMS.map((e) => [e.k, e.l])), none: "None yet", unsure: "Not sure" };

export const PROTOCOLS = [
  { k: "matter", l: "Matter" },
  { k: "thread", l: "Thread" },
  { k: "zigbee", l: "Zigbee" },
  { k: "z_wave", l: "Z-Wave" },
  { k: "wifi", l: "Wi-Fi" },
  { k: "bluetooth", l: "Bluetooth" },
  { k: "wired", l: "Wired" },
  { k: "proprietary", l: "Proprietary" },
] as const;
export const PROTOCOL_LABEL: Record<string, string> = Object.fromEntries(PROTOCOLS.map((p) => [p.k, p.l]));

export const HOME_AGE_LABEL: Record<string, string> = {
  under_10: "Under 10 years",
  "10_25": "10–25 years",
  "25_50": "25–50 years",
  over_50: "Over 50 years",
  unsure: "Not sure",
};

/** Equipment categories added to the product catalog. */
export const EQUIPMENT_CATEGORIES = [
  { k: "smart_control", l: "Control panels & hubs" },
  { k: "smart_lighting", l: "Smart lighting" },
  { k: "smart_security", l: "Security & access" },
  { k: "smart_climate", l: "Climate & comfort" },
  { k: "smart_water", l: "Water protection" },
  { k: "window_treatment", l: "Window treatments" },
  { k: "energy", l: "Energy & panels" },
  { k: "networking", l: "Networking" },
] as const;

export const EQUIPMENT_STATUS: Record<string, string> = {
  planned: "Planned",
  ordered: "Ordered",
  delivered: "Delivered",
  installed: "Installed",
  removed: "Removed",
};

export interface SmartPackage {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  price_min_cents: number | null;
  price_max_cents: number | null;
  price_open_ended: boolean;
  price_note: string | null;
  inclusions: string[];
  optional_upgrades: string[];
  image_url: string | null;
  available: boolean;
  sort: number;
}

const dollars = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/** "$1,800–$3,500" / "$5,000–$12,000+" / "From $799" / null. */
export function packageRange(p: Pick<SmartPackage, "price_min_cents" | "price_max_cents" | "price_open_ended">): string | null {
  const { price_min_cents: lo, price_max_cents: hi, price_open_ended: open } = p;
  if (lo == null && hi == null) return null;
  if (lo != null && hi != null) return `${dollars(lo)}–${dollars(hi)}${open ? "+" : ""}`;
  if (lo != null) return `From ${dollars(lo)}`;
  return `Up to ${dollars(hi!)}`;
}

/* ───────── Home Intelligence Assessment ───────── */

export const ASSESSMENT_AREAS = [
  { k: "condition", l: "Existing home condition", category: "modernization" },
  { k: "remodeling", l: "Remodeling opportunities", category: "remodeling" },
  { k: "smart_home", l: "Smart-home technology", category: "smart_home" },
  { k: "security", l: "Security", category: "security" },
  { k: "lighting", l: "Lighting", category: "electrical" },
  { k: "climate", l: "Climate & comfort", category: "hvac" },
  { k: "water", l: "Water protection", category: "smart_home" },
  { k: "energy", l: "Energy efficiency", category: "energy" },
  { k: "electrical", l: "Electrical modernization", category: "electrical" },
  { k: "other", l: "Other", category: "other" },
] as const;
export type AssessmentArea = (typeof ASSESSMENT_AREAS)[number]["k"];
export const AREA_LABEL: Record<string, string> = Object.fromEntries(ASSESSMENT_AREAS.map((a) => [a.k, a.l]));
export const AREA_CATEGORY: Record<string, string> = Object.fromEntries(ASSESSMENT_AREAS.map((a) => [a.k, a.category]));

export const PRIORITY_LABEL: Record<number, string> = { 1: "High priority", 2: "Medium priority", 3: "Lower priority" };
export const RATING_LABEL: Record<number, string> = { 1: "Needs attention", 2: "Fair", 3: "Adequate", 4: "Good", 5: "Excellent" };

export const ASSESSMENT_STATUS: Record<string, { l: string; tone: "muted" | "live" | "good" | "bad" }> = {
  draft: { l: "Draft", tone: "muted" },
  sent: { l: "Sent to customer", tone: "live" },
  responded: { l: "Customer responded", tone: "good" },
  converted: { l: "Converted to proposal", tone: "good" },
  archived: { l: "Archived", tone: "muted" },
};

export interface AssessmentRec {
  id: string;
  area: string;
  service_category: string | null;
  title: string;
  detail: string | null;
  kind: "recommended" | "optional";
  priority: number;
  cost_low_cents: number | null;
  cost_high_cents: number | null;
  specialist: string | null;
  rebate_note: string | null;
  rebate_source_url: string | null;
  energy_note: string | null;
  customer_choice: "interested" | "not_now" | null;
  sort: number;
}

export function costRange(lo: number | null, hi: number | null): string {
  if (lo == null && hi == null) return "Priced after scoping";
  if (lo != null && hi != null && lo !== hi) return `${dollars(lo)}–${dollars(hi)}`;
  return dollars((lo ?? hi)!);
}
