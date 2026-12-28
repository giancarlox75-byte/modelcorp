import { InvoiceForm } from "@/components/app/InvoiceForm";
import { findContacts } from "@/lib/platform/business";
import { requireAccount } from "@/lib/platform/db";

export const metadata = { title: "New quote or invoice" };

export default async function New({ searchParams }: { searchParams: Promise<{ kind?: string; customer?: string }> }) {
  const { account } = await requireAccount();
  const p = await searchParams;
  const kind = p.kind === "quote" ? "quote" : "invoice";
  return (
    <div className="app-page">
      <h1>New {kind}</h1>
      <InvoiceForm kind={kind} currency={account.currency} people={await findContacts(account, "", null, 500)} contactId={p.customer} />
    </div>
  );
}
