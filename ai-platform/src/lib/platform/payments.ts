import "server-only";
import type Stripe from "stripe";
import { cash, invoiceName } from "@/config/money";
import { stripe } from "./billing";
import type { Invoice } from "./business";
import { today } from "./clock";
import { db, logActivity, logError, must, type Account } from "./db";
import { notify } from "./email";
import { setup, siteUrl } from "./env";

/**
 * Card payments go straight to the customer's own Stripe account. ModelCorp never holds the
 * money and takes no share. Stripe checks who they are, and deals with refunds and disputes.
 */
type Payee = Pick<Account, "id" | "timezone" | "pay_account_id" | "pay_ready" | "pay_on">;
const invoicePage = (i: Pick<Invoice, "token">) => `${siteUrl()}/i/${i.token}`;

export const takesCards = (a: Payee) => setup().cards && Boolean(a.pay_account_id) && a.pay_ready && a.pay_on;

/** Opens Stripe's own sign-up for the customer's account, or carries on with it. */
export async function payOnboarding(a: Account, email: string, country: string) {
  let id = a.pay_account_id;
  if (!id) {
    const made = await stripe().accounts.create(
      { country, email, controller: { fees: { payer: "account" }, losses: { payments: "stripe" }, stripe_dashboard: { type: "full" }, requirement_collection: "stripe" }, metadata: { account_id: a.id } },
      { idempotencyKey: `pay-${a.id}-${country}` },
    );
    id = made.id;
    await must(db().from("accounts").update({ pay_account_id: id, pay_ready: false, pay_on: true }).eq("id", a.id).select("id"));
  }
  return (await stripe().accountLinks.create({ account: id, type: "account_onboarding", refresh_url: `${siteUrl()}/app/settings?cards=again#cards`, return_url: `${siteUrl()}/app/settings?cards=back#cards` })).url;
}

/** Asks Stripe whether this account can take cards now. */
export async function syncPayee(pay_account_id: string) {
  const s = await stripe().accounts.retrieve(pay_account_id);
  await must(db().from("accounts").update({ pay_ready: Boolean(s.charges_enabled) }).eq("pay_account_id", pay_account_id).select("id"));
  return Boolean(s.charges_enabled);
}

const readCheckout = (a: Payee, id: string) => stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent"] }, { stripeAccount: a.pay_account_id! });
const intentOf = (s: Stripe.Checkout.Session) => (typeof s.payment_intent === "object" ? s.payment_intent : null);

/** Where to send someone who pressed Pay. One invoice has one open checkout at a time, so two tabs can't pay twice. */
export async function payLink(i: Invoice, a: Payee): Promise<string> {
  const page = invoicePage(i);
  if (!takesCards(a) || i.kind !== "invoice" || i.status !== "sent" || i.total_cents < 1) return page;
  if (i.checkout_id) {
    // Not found means it was made in a Stripe account they have since replaced.
    const s = await readCheckout(a, i.checkout_id).catch((e: { statusCode?: number }) => {
      if (e.statusCode !== 404) throw e;
    });
    if (s?.status === "open" && s.url) return s.url;
    if (s && (s.payment_status === "paid" || intentOf(s)?.status === "processing")) return `${page}?paid=1`;
  }
  const name = invoiceName(i);
  const s = await stripe().checkout.sessions.create(
    {
      mode: "payment",
      line_items: [{ quantity: 1, price_data: { currency: i.currency.toLowerCase(), unit_amount: i.total_cents, product_data: { name } } }],
      ...(i.customer_email ? { customer_email: i.customer_email } : {}),
      metadata: { invoice: i.id },
      payment_intent_data: { description: `${name}, ${i.customer_name}`, metadata: { invoice: i.id } },
      success_url: `${page}?paid=1`,
      cancel_url: page,
    },
    { stripeAccount: a.pay_account_id!, idempotencyKey: `invoice-${i.id}-${i.checkout_id ?? "first"}` },
  );
  const kept = await must(db().from("invoices").update({ checkout_id: s.id }).eq("account_id", a.id).eq("id", i.id).eq("status", "sent").select("id"));
  if (!kept.length) {
    await stripe().checkout.sessions.expire(s.id, undefined, { stripeAccount: a.pay_account_id! });
    return page;
  }
  return s.url!;
}

/** Records a checkout if Stripe says it was paid. Safe to call any number of times. */
export async function settle(a: Payee, checkout_id: string): Promise<"paid" | "waiting"> {
  const s = await readCheckout(a, checkout_id);
  const intent = intentOf(s);
  // The customer's Stripe account may have other sales. Only ours carry an invoice id.
  if (!s.metadata?.invoice || !intent || s.payment_status !== "paid") return "waiting";
  const how = (await must(db().rpc("record_payment", { account: a.id, invoice: s.metadata.invoice, checkout: s.id, intent: intent.id, amount: s.amount_total, on_day: today(a) }))) as string;
  if (how === "paid" || how === "extra") {
    const i = (await must(db().from("invoices").select("*").eq("account_id", a.id).eq("id", s.metadata.invoice).single())) as Invoice;
    const name = invoiceName(i);
    const sum = cash(s.amount_total!, i.currency);
    await logActivity({ account_id: a.id, action: `${name} was paid by card`, detail: `${i.customer_name}, ${sum}`, outcome: "done" });
    if (how === "extra") await must(db().from("tasks").insert({ account_id: a.id, contact_id: i.contact_id, title: `${i.customer_name} paid ${sum} by card for ${name.toLowerCase()}, which wasn't waiting for it. Check it, and refund it in Stripe if it's extra.`.slice(0, 200), source: "payment" }).select("id"));
    await notify(a.id, `${i.customer_name} paid ${sum}`, `${name} was paid by card. The money is in your Stripe account.${how === "extra" ? "\n\nThe invoice was already paid or cancelled, so check whether to refund it in Stripe." : ""}\n\n${siteUrl()}/app/money/${i.id}`);
  }
  return "paid";
}

/** Before an invoice is marked paid or cancelled by hand: makes sure nobody can still pay it by card. */
export async function closeCheckout(a: Payee, i: Invoice) {
  if (!i.checkout_id || !a.pay_account_id || !setup().cards) return;
  let s: Stripe.Checkout.Session;
  try {
    s = await readCheckout(a, i.checkout_id);
    if (s.status === "open") return void (await stripe().checkout.sessions.expire(s.id, undefined, { stripeAccount: a.pay_account_id }));
  } catch (e) {
    // An extra payment would still be noticed and turned into a task, so this doesn't stand in the way.
    return logError("close checkout", e, a.id);
  }
  if (s.payment_status === "paid") {
    await settle(a, s.id);
    throw new Error("This invoice has just been paid by card.");
  }
  if (intentOf(s)?.status === "processing") throw new Error("A card or bank payment for this invoice is on its way. Wait until Stripe has finished it.");
}

/** News from customers' own Stripe accounts. */
export async function payeeEvent(event: Stripe.Event) {
  const payee = event.account!;
  const a = (await must(db().from("accounts").select("id, timezone, pay_account_id, pay_ready, pay_on").eq("pay_account_id", payee).maybeSingle())) as Payee | null;
  if (!a) return;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      if (event.data.object.metadata?.invoice) await settle(a, event.data.object.id);
      return;
    case "account.updated":
      await syncPayee(payee);
      return;
    case "account.application.deauthorized":
      await must(db().from("accounts").update({ pay_account_id: null, pay_ready: false }).eq("id", a.id).select("id"));
      return;
    case "charge.refunded": {
      const c = event.data.object;
      if (typeof c.payment_intent === "string") await must(db().rpc("record_refund", { account: a.id, intent: c.payment_intent, refunded: c.amount_refunded, on_day: today(a) }));
      return;
    }
    case "charge.dispute.created": {
      const d = event.data.object;
      const source = `dispute ${d.id}`;
      const ours = typeof d.payment_intent === "string" ? await must(db().from("payments").select("invoices(number, customer_name, contact_id)").eq("account_id", a.id).eq("intent_id", d.payment_intent).maybeSingle()) : null;
      const i = ours?.invoices as unknown as { number: number; customer_name: string; contact_id: string | null } | undefined;
      if (!i || (await must(db().from("tasks").select("id").eq("account_id", a.id).eq("source", source).limit(1))).length) return;
      const title = `${i.customer_name}'s bank is taking back their payment for ${invoiceName({ kind: "invoice", number: i.number }).toLowerCase()}. Answer in Stripe before its deadline.`.slice(0, 200);
      await must(db().from("tasks").insert({ account_id: a.id, contact_id: i.contact_id, title, source, due_on: today(a) }).select("id"));
      await notify(a.id, "A card payment is disputed", `${title}\n\nhttps://dashboard.stripe.com/disputes`);
    }
  }
}
