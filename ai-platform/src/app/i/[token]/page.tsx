import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import "../../app/app.css";
import { InvoicePaper } from "@/components/app/InvoicePaper";
import { Print, Submit } from "@/components/app/Forms";
import { cash, invoiceName } from "@/config/money";
import { acceptQuote, today, type Invoice } from "@/lib/platform/business";
import { db, must, type Account } from "@/lib/platform/db";
import { notify } from "@/lib/platform/email";
import { setup, siteUrl } from "@/lib/platform/env";

export const metadata: Metadata = { title: "Quote or invoice", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

async function accept(f: FormData) {
  "use server";
  const token = z.uuid().parse(f.get("token"));
  const q = await acceptQuote(token);
  if (q) after(notify(q.account_id, `${q.customer_name} accepted your quote`, `${invoiceName(q)} for ${cash(q.total_cents, q.currency)} was accepted.\n\nMake the invoice: ${siteUrl()}/app/money/${q.id}`));
  redirect(`/i/${token}`);
}

/** What our customer's customer sees. Whoever has the link can open it. */
export default async function Public({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const i = setup().data && z.uuid().safeParse(token).success ? ((await must(db().from("invoices").select("*, accounts(name, business_details, pay_details, timezone)").eq("token", token).neq("status", "draft").maybeSingle())) as (Invoice & { accounts: Account }) | null) : null;
  if (!i) notFound();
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
        <Print />
      </div>
      {over && <p className="notice no-print">This quote has run out. Ask {i.accounts.name} for a new one.</p>}
      <InvoicePaper i={i} from={i.accounts} />
    </main>
  );
}
