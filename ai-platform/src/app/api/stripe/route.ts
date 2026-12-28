import Stripe from "stripe";
import { stripe, syncSubscription } from "@/lib/platform/billing";
import { logError } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";

export async function POST(req: Request) {
  if (!setup().billing) return new Response(null, { status: 503 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") ?? "", process.env.STRIPE_WEBHOOK_SECRET!, undefined, Stripe.createSubtleCryptoProvider());
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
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
