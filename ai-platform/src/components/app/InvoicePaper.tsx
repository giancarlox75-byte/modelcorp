import { cash, invoiceName, lineCents, totals } from "@/config/money";
import type { Invoice } from "@/lib/platform/business";
import { calendarDay } from "@/lib/platform/format";

const states: Record<Invoice["status"], string> = { draft: "Draft, not sent", sent: "", accepted: "Accepted", paid: "Paid", void: "Cancelled" };

/** A quote or invoice as it looks on screen and on paper. */
export function InvoicePaper({ i, from }: { i: Invoice; from: { name: string; business_details: string; pay_details: string } }) {
  const t = totals(i.items, Number(i.tax_percent));
  const m = (c: number) => cash(c, i.currency);
  return (
    <article className="bill white">
      <header>
        <div>
          <h1>{invoiceName(i)}</h1>
          {states[i.status] && <p className="bill-state">{states[i.status]}</p>}
        </div>
        <address>
          <b>{from.name}</b>
          {from.business_details && `\n${from.business_details}`}
        </address>
      </header>
      <div className="bill-meta">
        <address>
          <span>For</span>
          <b>{i.customer_name}</b>
          {[i.customer_address, i.customer_email].filter(Boolean).map((l) => `\n${l}`)}
        </address>
        <dl>
          {i.issued_on && (
            <div>
              <dt>Date</dt>
              <dd>{calendarDay(i.issued_on)}</dd>
            </div>
          )}
          {i.due_on && (
            <div>
              <dt>{i.kind === "quote" ? "Holds until" : "Pay by"}</dt>
              <dd>{calendarDay(i.due_on)}</dd>
            </div>
          )}
        </dl>
      </div>
      <div className="md-table" tabIndex={0} role="region" aria-label="Lines">
        <table>
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Quantity</th>
              <th scope="col">Price</th>
              <th scope="col">Amount</th>
            </tr>
          </thead>
          <tbody>
            {i.items.map((x, n) => (
              <tr key={n}>
                <td>
                  {x.description}
                  <span className="each">
                    {x.quantity} × {m(x.unit_cents)}
                  </span>
                </td>
                <td>{x.quantity}</td>
                <td>{m(x.unit_cents)}</td>
                <td>{m(lineCents(x))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <dl className="bill-total">
        {t.tax > 0 && (
          <>
            <div>
              <dt>Subtotal</dt>
              <dd>{m(t.subtotal)}</dd>
            </div>
            <div>
              <dt>Tax, {Number(i.tax_percent)}%</dt>
              <dd>{m(t.tax)}</dd>
            </div>
          </>
        )}
        <div>
          <dt>Total</dt>
          <dd>{m(i.total_cents)}</dd>
        </div>
      </dl>
      {i.kind === "invoice" && ["draft", "sent"].includes(i.status) && from.pay_details && (
        <section>
          <h2>How to pay</h2>
          <p>{from.pay_details}</p>
        </section>
      )}
      {i.note && (
        <section>
          <p>{i.note}</p>
        </section>
      )}
    </article>
  );
}
