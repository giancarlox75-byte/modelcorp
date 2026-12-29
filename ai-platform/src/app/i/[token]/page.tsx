import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import "../../app/app.css";
import { InvoicePaper } from "@/components/app/InvoicePaper";
import { Print, Submit } from "@/components/app/Forms";
import { cash, invoiceName } from "@/config/money";
import { acceptQuote, type Invoice } from "@/lib/platform/business";
import { db, logError, must, type Account } from "@/lib/platform/db";
import { notify } from "@/lib/platform/email";
import { setup, siteUrl } from "@/lib/platform/env";
import { today } from "@/lib/platform/clock";
import { payLink, settle, takesCards } from "@/lib/platform/payments";

export const metadata: Metadata = { title: "Quote or invoice", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

async function accept(f: FormData) {
  "use server";
  const token = z.uuid().parse(f.get("token"));
  const q = await acceptQuote(token);
  if (q) after(notify(q.account_id, `${q.customer_name} accepted your quote`, `${invoiceName(q)} for ${cash(q.total_cents, q.currency)} was accepted.\n\nMake the invoice: ${siteUrl()}/app/money/${q.id}`));
  redirect(`/i/${token}`);
}

async function pay(f: FormData) {
  "use server";
  const token = z.uuid().parse(f.get("token"));
  const i = await read(token);
  if (!i) notFound();
  let to: string;
  try {
    to = await payLink(i, i.accounts);
  } catch (e) {
    await logError("pay by card", e, i.account_id);
    to = `/i/${token}?problem=1`;
  }
  redirect(to);
}

type Open = Invoice & { accounts: Account };
const read = async (token: string) => (setup().data && z.uuid().safeParse(token).success ? ((await must(db().from("invoices").select("*, accounts(*)").eq("token", token).neq("status", "draft").maybeSingle())) as Open | null) : null);

/** What our customer's customer sees. Whoever has the link can open it. */
export default async function Public({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ paid?: string; problem?: string }> }) {
  const { token } = await params;
  let i = await read(token);
  if (!i) notFound();
  const { paid, problem } = await searchParams;
  // Back from Stripe: look for ourselves, in case its message to us is still on the way.
  if (paid && i.status === "sent" && i.checkout_id && i.accounts.pay_account_id && setup().cards) {
    try {
      // Reading it again here would give the old answer: Next remembers reads within one page.
      if ((await settle(i.accounts, i.checkout_id)) === "paid") i = { ...i, status: "paid" };
    } catch (e) {
      await logError("card payment", e, i.account_id);
    }
  }
  const over = i.kind === "quote" && i.status === "sent" && Boolean(i.due_on && i.due_on < today(i.accounts));
  return (
    <main id="main" className="public-invoice">
      <div className="btns no-print">
        {i.kind === "quote" && i.status === "sent" && !over && (
          <form action={accept}>
            <input type="hidden" name="token" value={token} />
            <Submit kind="solid">Accept this quote</Submit>
          </form>
        )}
        {i.kind === "invoice" && i.status === "sent" && !paid && takesCards(i.accounts) && i.total_cents > 0 && (
          <form action={pay}>
            <input type="hidden" name="token" value={token} />
            <Submit kind="solid" wait="Opening">{`Pay ${cash(i.total_cents, i.currency)} by card`}</Submit>
          </form>
        )}
        <Print />
      </div>
      {paid && i.kind === "invoice" && (
        <p className="notice no-print" role="status">
          {i.status === "paid" ? "Thank you. Your payment arrived." : "Thank you. Your payment is being processed, and this page will show it once it's done."}
        </p>
      )}
      {problem && (
        <p className="notice no-print" role="alert">
          Card payment isn&rsquo;t working just now. Try again in a few minutes, or ask {i.accounts.name} how else to pay.
        </p>
      )}
      {over && <p className="notice no-print">This quote has run out. Ask {i.accounts.name} for a new one.</p>}
      <InvoicePaper i={i} from={i.accounts} />
    </main>
  );
}
