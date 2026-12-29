import "server-only";
import Stripe from "stripe";
import type { Billing, PlanId } from "@/config/plans";
import { db, must } from "./db";
import { rewardInvite } from "./invites";

export const stripe = () =>
  new Stripe(process.env.STRIPE_SECRET_KEY!, {
    httpClient: Stripe.createFetchHttpClient(),
    ...(process.env.STRIPE_API_URL ? (({ hostname, port, protocol }) => ({ host: hostname, port, protocol: protocol.replace(":", "") as "http" }))(new URL(process.env.STRIPE_API_URL)) : {}),
  });

const names = { "pro:monthly": "STRIPE_PRICE_PRO_MONTHLY", "pro:annual": "STRIPE_PRICE_PRO_ANNUAL", "business:monthly": "STRIPE_PRICE_BUSINESS_MONTHLY", "business:annual": "STRIPE_PRICE_BUSINESS_ANNUAL" } as const;

export const priceFor = (plan: "pro" | "business", billing: Billing) => process.env[names[`${plan}:${billing}`]]!;

function planFor(price: string): { plan: PlanId; billing: Billing } | null {
  const hit = Object.entries(names).find(([, env]) => process.env[env] === price);
  if (!hit) return null;
  const [plan, billing] = hit[0].split(":") as [PlanId, Billing];
  return { plan, billing };
}

/**
 * Copies a subscription's current state from Stripe to the account. It reads Stripe
 * again every time, so repeated or out-of-order webhooks can't leave a wrong plan.
 */
export async function syncSubscription(customer: string) {
  const list = await stripe().subscriptions.list({ customer, status: "all", limit: 20 });
  // past_due keeps access while Stripe retries the card; unpaid and canceled don't.
  const live = list.data.filter((s) => ["active", "trialing", "past_due"].includes(s.status)).sort((a, b) => b.created - a.created)[0];
  const item = live?.items.data[0];
  const match = item && planFor(item.price.id);
  if (live && !match) throw new Error(`Subscription ${live.id} has a price that isn't in the settings`);
  const [saved] = await must(
    db()
      .from("accounts")
      .update(
        live && match
          ? { plan: match.plan, billing_period: match.billing, billing_status: live.status, stripe_subscription_id: live.id, period_end: new Date(item.current_period_end * 1000).toISOString(), cancel_at_period_end: live.cancel_at_period_end || Boolean(live.cancel_at) }
          : { plan: "starter", billing_period: null, billing_status: list.data[0]?.status ?? "none", stripe_subscription_id: null, period_end: null, cancel_at_period_end: false },
      )
      .eq("stripe_customer_id", customer)
      .select("id"),
  );
  if (saved && live?.status === "active") await rewardInvite(saved.id);
}
