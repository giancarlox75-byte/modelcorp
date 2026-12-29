import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Copy, Form, Print, Submit } from "@/components/app/Forms";
import { InvoiceForm } from "@/components/app/InvoiceForm";
import { InvoicePaper } from "@/components/app/InvoicePaper";
import { cash, invoiceName } from "@/config/money";
import { findContacts, getInvoice, invoiceLink } from "@/lib/platform/business";
import { everyOptions } from "@/config/growth";
import { canAutomate } from "@/lib/platform/automation";
import { setup } from "@/lib/platform/env";
import { addRepeat, changeInvoice, removeRecord, toggleReminders } from "@/lib/platform/business-actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { today } from "@/lib/platform/clock";
import { takesCards } from "@/lib/platform/payments";

export const metadata = { title: "Quote or invoice" };

function Change({ id, to, kind = "line", children }: { id: string; to: string; kind?: "solid" | "line" | "text"; children: string }) {
  return (
    <Form action={changeInvoice}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="to" value={to} />
      <Submit kind={kind}>{children}</Submit>
    </Form>
  );
}

export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  const i = z.uuid().safeParse(id).success ? await getInvoice(account.id, id) : null;
  if (!i) notFound();
  const link = invoiceLink(i);
  const name = invoiceName(i);
  const draft = i.status === "draft";
  const paid = i.status === "paid" ? (await must(db().from("payments").select("amount_cents, refunded_cents").eq("account_id", account.id).eq("invoice_id", id).limit(1)))[0] : undefined;
  return (
    <div className="app-page">
      <p className="no-print back">
        <Link href="/app/money" className="textlink">
          Money
        </Link>
      </p>
      <div className="btns no-print invoice-actions">
        {draft && (
          <Change id={id} to="issue" kind="solid">
            {`Finish this ${i.kind}`}
          </Change>
        )}
        {i.kind === "invoice" && i.status === "sent" && (
          <Form action={changeInvoice} className="paid-form">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="to" value="paid" />
            <div className="field field-short">
              <label htmlFor="on">Paid on</label>
              <input id="on" name="on" type="date" defaultValue={today(account)} required />
            </div>
            <Submit kind="solid">Mark paid</Submit>
          </Form>
        )}
        {i.kind === "quote" && ["sent", "accepted"].includes(i.status) && (
          <Change id={id} to="invoice" kind="solid">
            Make the invoice
          </Change>
        )}
        {!draft && i.status !== "void" && (
          <>
            <Copy text={link}>Copy the link</Copy>
            <Link href={`/app?ask=${encodeURIComponent(`Email ${name.toLowerCase()} to ${i.customer_name}${i.customer_email ? ` at ${i.customer_email}` : ""}, with its link.`)}`} className="btn btn-line btn-sm">
              Email it
            </Link>
          </>
        )}
        <Print />
      </div>
      <p className="lead no-print">
        {draft
          ? "Only you can see this. Finishing it fixes the numbers and gives it a private link to send."
          : i.status === "void"
            ? "Cancelled. It stays in your records, and its link says so."
            : paid
              ? `Paid by card, into your Stripe account.${paid.refunded_cents ? ` ${cash(paid.refunded_cents, i.currency)} was refunded.` : ""}`
              : `Whoever has the link can open it${i.status !== "sent" ? "" : i.kind === "quote" ? " and accept it" : takesCards(account) ? " and pay by card" : ""}.`}
      </p>
      {!account.business_details && (
        <p className="notice no-print">
          <Link href="/app/settings#business" className="textlink">
            Add your address and how to pay you
          </Link>
          , so they&rsquo;re printed here.
        </p>
      )}
      {account.auto_remind && canAutomate(account) && i.kind === "invoice" && i.status === "sent" && i.customer_email && (
        <form action={toggleReminders} className="btns no-print">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="remind" value={String(!i.remind)} />
          <span className="empty">{i.remind ? `Reminders go out by themselves once it's late. ${i.reminders} of 3 sent.` : "No automatic reminders for this one."}</span>
          <Submit kind="text">{i.remind ? "Don't remind them" : "Remind them"}</Submit>
        </form>
      )}
      <InvoicePaper i={i} from={account} />
      {i.kind === "invoice" && i.status !== "void" && (
        <details className="custom no-print" id="repeat">
          <summary>Repeat this invoice</summary>
          <Form action={addRepeat} className="stack">
            <input type="hidden" name="id" value={id} />
            <div className="pair">
              <div className="field">
                <label htmlFor="every">Every</label>
                <select id="every" name="every" defaultValue="month">
                  {everyOptions.map((e) => (
                    <option key={e}>{e}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="first_on">Starting on</label>
                <input id="first_on" name="first_on" type="date" required min={today(account)} defaultValue={today(account, 30)} />
              </div>
              <div className="field">
                <label htmlFor="days_to_pay">Days to pay</label>
                <input id="days_to_pay" name="days_to_pay" inputMode="numeric" required defaultValue="14" />
              </div>
            </div>
            {canAutomate(account) && setup().email && i.customer_email ? (
              <label className="tick">
                <input type="checkbox" name="send" defaultChecked />
                <span>Finish it and email it to {i.customer_email} by itself</span>
              </label>
            ) : (
              <p className="empty">Each one waits for you as a draft.{!canAutomate(account) && " On Pro and Business, it can be sent by itself."}</p>
            )}
            <Submit kind="solid">Repeat it</Submit>
          </Form>
        </details>
      )}
      {draft && (
        <section className="no-print">
          <h2>Change it</h2>
          <InvoiceForm i={i} kind={i.kind} currency={account.currency} people={await findContacts(account, "", null, 500)} />
        </section>
      )}
      <div className="doc-foot no-print">
        {draft ? (
          <Confirm action={removeRecord} fields={{ table: "invoices", id }} sure="Delete this draft?">
            Delete draft
          </Confirm>
        ) : paid ? (
          <a href="https://dashboard.stripe.com/payments" target="_blank" rel="noopener" className="textlink">
            Refund it in Stripe
          </a>
        ) : i.status === "paid" ? (
          <Change id={id} to="unpaid" kind="text">
            It wasn&rsquo;t paid after all
          </Change>
        ) : (
          i.status !== "void" && (
            <Change id={id} to="void" kind="text">
              {`Cancel this ${i.kind}`}
            </Change>
          )
        )}
      </div>
    </div>
  );
}
