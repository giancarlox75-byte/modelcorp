import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Copy, Form, Print, Submit } from "@/components/app/Forms";
import { InvoiceForm } from "@/components/app/InvoiceForm";
import { InvoicePaper } from "@/components/app/InvoicePaper";
import { invoiceName } from "@/config/money";
import { findContacts, getInvoice, invoiceLink, today } from "@/lib/platform/business";
import { changeInvoice, removeRecord } from "@/lib/platform/business-actions";
import { requireAccount } from "@/lib/platform/db";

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
            : `Whoever has the link can open it${i.kind === "quote" && i.status === "sent" ? " and accept it" : ""}.`}
      </p>
      {!account.business_details && (
        <p className="notice no-print">
          <Link href="/app/settings#business" className="textlink">
            Add your address and how to pay you
          </Link>
          , so they&rsquo;re printed here.
        </p>
      )}
      <InvoicePaper i={i} from={account} />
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
