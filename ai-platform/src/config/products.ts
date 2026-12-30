/** What a product earns and when to order more. Plain sums, with nothing assumed: a number nobody gave stays missing. */
export type Costs = { price_cents: number | null; cost_cents: number | null; ship_cents: number | null; fees_cents: number | null; ads_cents: number | null };
export type Product = Costs & {
  id: string; name: string; sku: string; asin: string; channel: "fba" | "other"; stage: Stage; stock: number | null; inbound: number | null;
  sold_30: number | null; lead_days: number | null; counted_on: string | null; notes: string; updated_at: string;
};
export const productStages = { idea: "Idea", ordered: "Ordered", selling: "Selling", stopped: "Stopped" } as const;
export type Stage = keyof typeof productStages;
export const channels = { fba: "Amazon FBA", other: "Somewhere else" } as const;

/** Days of stock to keep in hand when an order arrives, and how long an order should last. */
export const SPARE_DAYS = 14;
export const ORDER_DAYS = 60;

const parts = { price_cents: "selling price", cost_cents: "product cost", ship_cents: "shipping to the warehouse", fees_cents: "marketplace fees", ads_cents: "ads" } as const;

/** What's left of one sale. Without price, cost and fees it isn't a profit, so there's none. */
export function earns(p: Costs) {
  const missing = (Object.keys(parts) as (keyof Costs)[]).filter((k) => p[k] === null).map((k) => parts[k]);
  if (!p.price_cents || p.cost_cents === null || p.fees_cents === null) return { profit: null, margin: null, back: null, missing };
  const spent = p.cost_cents + (p.ship_cents ?? 0);
  const profit = p.price_cents - spent - p.fees_cents - (p.ads_cents ?? 0);
  return { profit, margin: profit / p.price_cents, back: spent ? profit / spent : null, missing };
}

const addDays = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

/** When stock runs out at the pace of the last 30 days, and by when to order more. */
export function lasts(p: Pick<Product, "stock" | "inbound" | "sold_30" | "lead_days" | "counted_on" | "stage">, today: string) {
  if (p.stage !== "selling" || p.stock === null || !p.sold_30) return null;
  const pace = p.sold_30 / 30;
  const from = p.counted_on ?? today;
  const out_on = addDays(from, Math.floor(p.stock / pace));
  const all = p.stock + (p.inbound ?? 0);
  if (p.lead_days === null) return { out_on, order_by: null, order: null, now: false };
  const order_by = addDays(from, Math.floor(all / pace) - p.lead_days - SPARE_DAYS);
  const passed = Math.max(0, Math.round((Date.parse(today) - Date.parse(from)) / 864e5));
  const left = Math.max(0, all - passed * pace);
  return { out_on, order_by, order: Math.max(0, Math.ceil(pace * (p.lead_days + SPARE_DAYS + ORDER_DAYS) - left)), now: order_by <= today };
}

const some = (list: string[]) => (list.length > 3 ? `${list.slice(0, 3).join(", ")} and ${list.length - 3} more` : list.join(", "));

/** Problems with products that plain counting can find. */
export function noticedProducts(list: Product[], today: string, show: (cents: number) => string) {
  const out: { title: string; evidence: string; matters: string; action: string; request: string }[] = [];
  const selling = list.filter((p) => p.stage === "selling");
  const order = selling.filter((p) => lasts(p, today)?.now);
  if (order.length)
    out.push({
      title: order.length === 1 ? `Time to order more ${order[0].name}` : `${order.length} products need ordering`,
      evidence: `${some(order.map((p) => `${p.name} may run out around ${lasts(p, today)!.out_on}`))}, at the pace of the last 30 days.`,
      matters: "Selling out stops your sales until more stock arrives.",
      action: "Plan the order",
      request: "Look at my products that need ordering. Tell me how many of each to order and by when, what it will cost, and write the message to my supplier for me to approve.",
    });
  const losing = selling.filter((p) => (earns(p).profit ?? 0) < 0);
  if (losing.length)
    out.push({
      title: losing.length === 1 ? `${losing[0].name} loses money on every sale` : `${losing.length} products lose money on every sale`,
      evidence: `${some(losing.map((p) => `${p.name}: ${show(earns(p).profit!)} a sale`))}.`,
      matters: "Selling more of these makes it worse.",
      action: "Find a fix",
      request: "Some of my products lose money on every sale. Show me where the money goes for each, and what price or cost would fix it.",
    });
  return out;
}
