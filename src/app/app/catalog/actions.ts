"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { CATEGORIES, FINISH_OPTIONS, PRICE_SOURCES, STUDIO_KINDS, SURFACES, UNITS } from "@/lib/catalog/types";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v ?? null);
const optText = (max: number) => z.preprocess(blank, z.string().trim().max(max).nullable());
const optUrl = z.preprocess(blank, z.string().trim().url("Enter a full link starting with https://").max(1000).refine((u) => /^https?:\/\//i.test(u), "Use an http(s) link").nullable());
const optEnum = <T extends readonly [string, ...string[]]>(vals: T) => z.preprocess(blank, z.enum(vals).nullable());
/** Inches in the form → meters in the database. */
const optInches = z.preprocess(blank, z.coerce.number({ message: "Enter inches as a number" }).positive("Must be above 0").max(200, "Too large").nullable());
const optMoney = z.preprocess(
  (v) => (blank(v) == null ? null : Number(String(v).replace(/[$,\s]/g, ""))),
  z.number({ message: "Enter a dollar amount" }).finite("Enter a dollar amount").nonnegative("Can't be negative").max(1_000_000, "Too large").nullable(),
);

const ProductInput = z.object({
  name: z.string().trim().min(1, "Enter the product name").max(200),
  manufacturer: optText(120),
  sku: optText(80),
  supplier_id: z.preprocess(blank, z.string().uuid().nullable()),
  category: z.enum(CATEGORIES),
  studio_link: z.preprocess(blank, z.string().max(40).nullable()),
  finish_key: optEnum(FINISH_OPTIONS.map((f) => f.k) as [string, ...string[]]),
  width_in: optInches,
  depth_in: optInches,
  height_in: optInches,
  price: optMoney,
  price_unit: optEnum(UNITS),
  coverage_sqft: z.preprocess(blank, z.coerce.number({ message: "Enter sq ft as a number" }).positive("Must be above 0").max(500).nullable()),
  price_source: optEnum(PRICE_SOURCES),
  price_checked_on: z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date").nullable()),
  lead_time_days: z.preprocess(blank, z.coerce.number().int("Whole days").min(0).max(365).nullable()),
  product_url: optUrl,
  image_url: optUrl,
  description: optText(2000),
  active: z.boolean(),
  service_category: z.preprocess(blank, z.string().regex(/^[a-z][a-z0-9_]{1,39}$/).nullable()),
  install_cost: optMoney,
  warranty_months: z.preprocess(blank, z.coerce.number().int("Whole months").min(0).max(600).nullable()),
  licensed_trade: optEnum(["electrical", "plumbing", "hvac", "solar_battery", "roofing", "low_voltage"] as const),
  manual_url: z.preprocess(blank, z.string().trim().max(1000).regex(/^https:\/\//, "Manual links must start with https://").nullable()),
  compatibility_notes: optText(1000),
});

const PROTOCOL_KEYS = ["matter", "thread", "zigbee", "z_wave", "wifi", "bluetooth", "wired", "proprietary"];
const ECOSYSTEM_KEYS = ["apple_home", "google_home", "alexa", "smartthings", "home_assistant"];

function fail(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { error: "Please check the highlighted fields.", fieldErrors };
}

async function admin() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!isFinanceRole(profile?.role)) return { error: "Only the owner or an administrator can edit the catalog." } as const;
  return { supabase, user } as const;
}

const IN_TO_M = 0.0254;
const m = (v: number | null) => (v == null ? null : Math.round(v * IN_TO_M * 10000) / 10000);

export async function saveProduct(productId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  if (productId && !z.string().uuid().safeParse(productId).success) return { error: "Unknown product." };
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const f = (k: string) => form.get(k);
  const parsed = ProductInput.safeParse({
    name: f("name"), manufacturer: f("manufacturer"), sku: f("sku"), supplier_id: f("supplier_id"), category: f("category"), studio_link: f("studio_link"),
    finish_key: f("finish_key"), width_in: f("width_in"), depth_in: f("depth_in"), height_in: f("height_in"), price: f("price"), price_unit: f("price_unit"),
    coverage_sqft: f("coverage_sqft"), price_source: f("price_source"), price_checked_on: f("price_checked_on"), lead_time_days: f("lead_time_days"),
    product_url: f("product_url"), image_url: f("image_url"), description: f("description"), active: f("active") === "on",
    service_category: f("service_category"), install_cost: f("install_cost"), warranty_months: f("warranty_months"), licensed_trade: f("licensed_trade"),
    manual_url: f("manual_url"), compatibility_notes: f("compatibility_notes"),
  });
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;

  // studio_link is "kind:vanity_floating" or "surface:marble" (or empty).
  let studio_kind: string | null = null;
  let surface_material: string | null = null;
  if (d.studio_link) {
    const [t, v] = d.studio_link.split(":");
    if (t === "kind" && STUDIO_KINDS.some((k) => k.k === v)) studio_kind = v;
    else if (t === "surface" && SURFACES.some((s) => s.k === v)) surface_material = v;
    else return { error: "Pick a valid 3D studio match.", fieldErrors: { studio_link: "Invalid" } };
  }

  const fe: Record<string, string> = {};
  if (d.price != null) {
    if (!d.price_unit) fe.price_unit = "Pick a unit";
    if (!d.price_source) fe.price_source = "Where is this price from?";
    if (d.price_unit === "box" && d.coverage_sqft == null) fe.coverage_sqft = "Sq ft per box is needed for box prices";
    if (d.price_checked_on && d.price_checked_on > new Date().toISOString().slice(0, 10)) fe.price_checked_on = "Can't be in the future";
  }
  if (surface_material && d.price_unit === "each") fe.price_unit = "Floor and wall products are priced per sq ft or per box";
  if (Object.keys(fe).length) return { error: "Please check the highlighted fields.", fieldErrors: fe };

  if (d.supplier_id) {
    const { data: sup } = await a.supabase.from("suppliers").select("id").eq("id", d.supplier_id).maybeSingle();
    if (!sup) return { error: "That supplier no longer exists.", fieldErrors: { supplier_id: "Not found" } };
  }

  const priced = d.price != null;
  const row = {
    name: d.name,
    manufacturer: d.manufacturer,
    sku: d.sku,
    supplier_id: d.supplier_id,
    category: d.category,
    studio_kind,
    surface_material,
    finish_key: d.finish_key,
    width_m: m(d.width_in),
    depth_m: m(d.depth_in),
    height_m: m(d.height_in),
    price_cents: priced ? Math.round(d.price! * 100) : null,
    price_unit: priced ? d.price_unit : null,
    coverage_sqft: d.coverage_sqft,
    price_source: priced ? d.price_source : null,
    // A price is always stored with the day it was checked (today unless given).
    price_checked_at: priced ? new Date(`${d.price_checked_on ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`).toISOString() : null,
    lead_time_days: d.lead_time_days,
    product_url: d.product_url,
    image_url: d.image_url,
    description: d.description,
    active: d.active,
    service_category: d.service_category,
    install_cost_cents: d.install_cost == null ? null : Math.round(d.install_cost * 100),
    warranty_months: d.warranty_months,
    licensed_trade: d.licensed_trade,
    manual_url: d.manual_url,
    compatibility_notes: d.compatibility_notes,
    protocols: form.getAll("protocols").map(String).filter((x) => PROTOCOL_KEYS.includes(x)),
    ecosystems: form.getAll("ecosystems").map(String).filter((x) => ECOSYSTEM_KEYS.includes(x)),
  };

  const { error } = productId
    ? await a.supabase.from("catalog_products").update(row).eq("id", productId)
    : await a.supabase.from("catalog_products").insert({ ...row, created_by: a.user.id });
  if (error) return { error: error.message };
  revalidatePath("/app/catalog");
  return { ok: true };
}

/** Products are archived, never deleted: saved designs may still point at them. */
export async function setProductActive(productId: string, active: boolean): Promise<ActionState> {
  if (!z.string().uuid().safeParse(productId).success) return { error: "Unknown product." };
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("catalog_products").update({ active }).eq("id", productId);
  if (error) return { error: error.message };
  revalidatePath("/app/catalog");
  return { ok: true };
}

const SupplierInput = z.object({
  name: z.string().trim().min(1, "Enter the supplier name").max(160),
  website: optUrl,
  contact_name: optText(120),
  email: z.preprocess(blank, z.string().trim().email("Enter a valid email").max(200).nullable()),
  phone: optText(40),
  account_number: optText(80),
  notes: optText(4000),
  active: z.boolean(),
});

export async function saveSupplier(supplierId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  if (supplierId && !z.string().uuid().safeParse(supplierId).success) return { error: "Unknown supplier." };
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const f = (k: string) => form.get(k);
  const parsed = SupplierInput.safeParse({
    name: f("name"), website: f("website"), contact_name: f("contact_name"), email: f("email"), phone: f("phone"), account_number: f("account_number"), notes: f("notes"), active: f("active") === "on",
  });
  if (!parsed.success) return fail(parsed.error);
  const { error } = supplierId
    ? await a.supabase.from("suppliers").update(parsed.data).eq("id", supplierId)
    : await a.supabase.from("suppliers").insert({ ...parsed.data, integration: "manual", created_by: a.user.id });
  if (error) return { error: error.message };
  revalidatePath("/app/catalog");
  return { ok: true };
}
