import "server-only";
import { z } from "zod";
import { cash, toCents } from "@/config/money";
import { earns, lasts, type Product } from "@/config/products";
import { today } from "./clock";
import { db, must, type Account } from "./db";

const MOST = 1000;
export const products = async (a: Account) => (await must(db().from("products").select("*").eq("account_id", a.id).order("created_at").limit(MOST))) as Product[];

const money = z.number().min(0).max(1e7).nullable();
const count = z.number().int().min(0).max(1e8).nullable();
export const productInput = z.object({
  name: z.string().trim().min(1).max(200),
  sku: z.string().trim().max(60).describe("The seller's own code for it"),
  asin: z.string().trim().toUpperCase().regex(/^([A-Z0-9]{10})?$/).describe("Amazon's 10-character code, or empty"),
  channel: z.enum(["fba", "other"]),
  stage: z.enum(["idea", "ordered", "selling", "stopped"]),
  price: money.describe("Selling price of one"),
  cost: money.describe("What one costs from the supplier"),
  shipping: money.describe("Freight, duty and prep to get one to the warehouse"),
  fees: money.describe("All marketplace fees on one sale: referral, fulfillment and storage"),
  ads: money.describe("Ad spend per item sold"),
  stock: count.describe("Ready to sell now"),
  inbound: count.describe("Ordered or on the way"),
  sold_30_days: count,
  lead_days: z.number().int().min(0).max(365).nullable().describe("Days from ordering until it can be sold"),
  notes: z.string().max(4000),
});
export type ProductInput = Partial<z.infer<typeof productInput>> & { id?: string };

/** Adds or changes products, matched by id or by the seller's own code. What isn't given stays as it was. */
export async function saveProducts(a: Account, list: ProductInput[]) {
  const have = await products(a);
  const byId = new Map(have.map((p) => [p.id, p]));
  const bySku = new Map(have.filter((p) => p.sku).map((p) => [p.sku.toLowerCase(), p.id]));
  const rows = new Map<string, Record<string, unknown>>();
  const now = new Date().toISOString();
  for (const { id: given, price, cost, shipping, fees, ads, sold_30_days, ...rest } of list) {
    if (given && !byId.has(given)) throw new Error("There's no product with that id.");
    const sku = rest.sku?.toLowerCase();
    const same = sku ? bySku.get(sku) : undefined;
    if (given && same && same !== given) throw new Error(`Another product already uses the code ${rest.sku}.`);
    const id = given ?? same ?? crypto.randomUUID();
    const old = rows.get(id) ?? byId.get(id);
    if (!old && !rest.name) throw new Error("A new product needs a name.");
    const cents = Object.entries({ price_cents: price, cost_cents: cost, ship_cents: shipping, fees_cents: fees, ads_cents: ads }).map(([k, v]) => [k, typeof v === "number" ? toCents(v) : v]);
    const changes = Object.fromEntries([...Object.entries(rest), ...cents, ["sold_30", sold_30_days]].filter(([, v]) => v !== undefined));
    const counted = ["stock", "inbound", "sold_30"].some((k) => k in changes && changes[k] !== (old as Record<string, unknown> | undefined)?.[k]);
    const blank = { sku: "", asin: "", channel: "fba", stage: "idea", price_cents: null, cost_cents: null, ship_cents: null, fees_cents: null, ads_cents: null, stock: null, inbound: null, sold_30: null, lead_days: null, counted_on: null, notes: "", created_at: now };
    // Found by its code: keep the owner's spelling of it.
    if (!given && same) delete changes.sku;
    rows.set(id, { ...blank, ...old, ...changes, ...(counted && { counted_on: today(a) }), id, account_id: a.id, updated_at: now });
    if (sku) bySku.set(sku, id);
  }
  const added = [...rows.keys()].filter((id) => !byId.has(id)).length;
  if (have.length + added > MOST) throw new Error(`A workspace can keep ${MOST} products.`);
  const saved = (await must(db().from("products").upsert([...rows.values()]).select("*"))) as Product[];
  return { saved, added };
}

/** A product with its sums done, for the AI. */
export function told(a: Account, p: Product) {
  const m = (c: number | null) => (c === null ? null : cash(c, a.currency));
  const e = earns(p);
  const l = lasts(p, today(a));
  return {
    id: p.id, name: p.name, sku: p.sku || undefined, asin: p.asin || undefined, sold_on: p.channel === "fba" ? "Amazon FBA" : "elsewhere", stage: p.stage,
    price: m(p.price_cents), cost: m(p.cost_cents), shipping: m(p.ship_cents), fees: m(p.fees_cents), ads: m(p.ads_cents),
    profit_each: m(e.profit), margin_percent: e.margin === null ? null : Math.round(e.margin * 1000) / 10, return_on_stock_percent: e.back === null ? null : Math.round(e.back * 1000) / 10,
    not_known_yet: e.missing.length ? e.missing : undefined,
    stock: p.stock, inbound: p.inbound, sold_30_days: p.sold_30, lead_days: p.lead_days, numbers_from: p.counted_on,
    ...(l && { runs_out_on: l.out_on, order_by: l.order_by, order_about: l.order, order_now: l.now }), notes: p.notes || undefined,
  };
}
