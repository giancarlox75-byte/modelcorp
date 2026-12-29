import Stripe from "stripe";
import { stripe, syncSubscription } from "@/lib/platform/billing";
import { logError } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { payeeEvent } from "@/lib/platform/payments";
import { readBody } from "@/lib/platform/body";

export async function POST(req: Request) {
  const on = setup();
  if (!on.billing && !on.cards) return new Response(null, { status: 503 });
  const sent = await readBody(req, 1_000_000);
  if (!sent) return new Response(null, { status: 413 });
  const body = new TextDecoder().decode(sent);
  const signed = async (secret?: string) => (secret ? stripe().webhooks.constructEventAsync(body, req.headers.get("stripe-signature") ?? "", secret, undefined, Stripe.createSubtleCryptoProvider()).catch(() => null) : null);
  // Each webhook in Stripe has its own secret: one for our subscriptions, one for customers' own accounts.
  const payee = on.cards ? await signed(process.env.STRIPE_CONNECT_WEBHOOK_SECRET) : null;
  if (payee?.account) {
    // Customers' test sales arrive here too. They aren't money.
    if (payee.livemode === /_test_/.test(process.env.STRIPE_SECRET_KEY!)) return new Response(null, { status: 200 });
    try {
      await payeeEvent(payee);
    } catch (e) {
      await logError("card payment", e);
      return new Response(null, { status: 500 });
    }
    return new Response(null, { status: 200 });
  }
  const event = on.billing ? await signed(process.env.STRIPE_WEBHOOK_SECRET) : null;
  if (!event || event.account) return new Response("Bad signature", { status: 400 });
  if (event.type === "checkout.session.completed" || event.type.startsWith("customer.subscription.")) {
    const { customer } = event.data.object as { customer: string | { id: string } | null };
    try {
      if (customer) await syncSubscription(typeof customer === "string" ? customer : customer.id);
    } catch (e) {
      // Not a 200, so Stripe tries again.
      await logError("billing", e);
      return new Response(null, { status: 500 });
    }
  }
  return new Response(null, { status: 200 });
}
