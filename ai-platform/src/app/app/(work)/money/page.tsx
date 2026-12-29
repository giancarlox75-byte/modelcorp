import Link from "next/link";
import { Confirm, Download, Form, Submit } from "@/components/app/Forms";
import { cash, invoiceName } from "@/config/money";
import { report, type Invoice } from "@/lib/platform/business";
import { repeatsOf } from "@/lib/platform/automation";
import { addEntry, removeRecord, removeRepeat, toggleRepeat } from "@/lib/platform/business-actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";
import { setup } from "@/lib/platform/env";
import { today } from "@/lib/platform/clock";

export const metadata = { title: "Money" };

type Entry = { id: string; invoice_id: string | null; kind: "in" | "out"; day: string; amount_cents: number; category: string; note: string };
const quote = (s: string) => `"${s.replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`; // the ' stops a spreadsheet from running a note as a formula

export default async function Money() {
  const { account } = await requireAccount();
  const now = today(account);
  const first = new Date(`${now.slice(0, 7)}-01T00:00:00Z`);
  first.setUTCMonth(first.getUTCMonth() - 5);
  const [r, month, invoices, entries, repeats] = await Promise.all([
    report(account, first.toISOString().slice(0, 10), now),
    report(account, `${now.slice(0, 7)}-01`, now),
    must(db().from("invoices").select("*").eq("account_id", account.id).order("created_at", { ascending: false }).limit(100)) as Promise<Invoice[]>,
    must(db().from("entries").select("*").eq("account_id", account.id).order("day", { ascending: false }).order("created_at", { ascending: false }).limit(1000)) as Promise<Entry[]>,
    repeatsOf(account.id),
  ]);
  const m = (c: number) => cash(c, account.currency);
  const top = Math.max(1, ...r.months.flatMap((x) => [x.in_cents, x.out_cents]));
  const name = (x: string) => new Date(`${x}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const csv = ["Day,In or out,Amount,Category,Note", ...entries.map((e) => [e.day, e.kind, (e.amount_cents / 100).toFixed(2), quote(e.category), quote(e.note)].join(","))].join("\n");
  const waiting = invoices.filter((i) => i.kind === "invoice" && i.status === "sent" && i.currency === account.currency).reduce((t, i) => t + i.total_cents, 0);
  return (
    <div className="app-page">
      <h1>Money</h1>
      <p className="lead">Quotes, invoices, and what came in and went out. This is your own record, not a bank feed or a tax return.</p>
      <div className="btns">
        <Link href="/app/money/new?kind=invoice" className="btn btn-solid btn-sm">
          New invoice
        </Link>
        <Link href="/app/money/new?kind=quote" className="btn btn-line btn-sm">
          New quote
        </Link>
      </div>
      <dl className="stats">
        {[
          ["In this month", m(month.in_cents)],
          ["Out this month", m(month.out_cents)],
          ["Left this month", m(month.in_cents - month.out_cents)],
          ["Waiting to be paid", m(waiting)],
        ].map(([l, v]) => (
          <div key={l}>
            <dt>{l}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      <figure className="flow">
        <figcaption>
          <b>Last six months</b>
          <span>
            <i className="mark mark-available" aria-hidden /> In
          </span>
          <span>
            <i className="mark mark-planned" aria-hidden /> Out
          </span>
        </figcaption>
        <table>
          <thead className="sr">
            <tr>
              <th scope="col">Month</th>
              <th scope="col">In and out</th>
            </tr>
          </thead>
          <tbody>
            {r.months.map((x) => (
              <tr key={x.month}>
                <th scope="row">{name(x.month)}</th>
                <td>
                  <p>
                    <i style={{ width: `${(x.in_cents / top) * 100}%` }} />
                    <span>
                      <span className="sr">In </span>
                      {m(x.in_cents)}
                    </span>
                  </p>
                  <p>
                    <i className="out" style={{ width: `${(x.out_cents / top) * 100}%` }} />
                    <span>
                      <span className="sr">Out </span>
                      {m(x.out_cents)}
                    </span>
                  </p>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </figure>

      <h2>Quotes and invoices</h2>
      {invoices.length ? (
        <ul className="list">
          {invoices.map((i) => (
            <li key={i.id}>
              <Link href={`/app/money/${i.id}`}>
                <b>
                  {i.customer_name}, {cash(i.total_cents, i.currency)}
                </b>
                <span>
                  {invoiceName(i)}, {i.kind === "invoice" && i.status === "sent" && i.due_on && i.due_on < now ? "late" : i.status}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">None yet. Make one here, or ask in a chat: &ldquo;Write a quote for Ana: two oak shelves at $240 each.&rdquo;</p>
      )}

      {repeats.length > 0 && (
        <>
          <h2>Repeat invoices</h2>
          <ul className="plain">
            {repeats.map((x) => (
              <li key={x.id}>
                <span>
                  <b>
                    {x.customer_name}, {cash(x.total_cents, x.currency)}
                  </b>
                  <span className="task-notes">
                    Every {x.every}. {x.enabled ? `Next: ${calendarDay(x.next_on)}, ${x.send ? "sent by itself" : "waits as a draft"}` : "Off"}
                  </span>
                </span>
                <form action={toggleRepeat}>
                  <input type="hidden" name="id" value={x.id} />
                  <input type="hidden" name="enabled" value={String(!x.enabled)} />
                  <Submit kind="text">{x.enabled ? "Turn off" : "Turn on"}</Submit>
                </form>
                <Confirm action={removeRepeat} fields={{ id: x.id }} sure="Stop repeating this? Invoices already made stay.">
                  Remove
                </Confirm>
              </li>
            ))}
          </ul>
          {!setup().routines && <p className="empty">The scheduler isn&rsquo;t switched on yet, so these won&rsquo;t start by themselves.</p>}
        </>
      )}

      <h2>In and out</h2>
      <Form action={addEntry} className="inline entry-form">
        <div className="field field-short">
          <label htmlFor="kind">In or out</label>
          <select id="kind" name="kind" defaultValue="out">
            <option value="out">Out</option>
            <option value="in">In</option>
          </select>
        </div>
        <div className="field field-short">
          <label htmlFor="amount">Amount, {account.currency}</label>
          <input id="amount" name="amount" inputMode="decimal" required />
        </div>
        <div className="field field-short">
          <label htmlFor="day">Day</label>
          <input id="day" name="day" type="date" required defaultValue={now} />
        </div>
        <div className="field field-short">
          <label htmlFor="category">Category</label>
          <input id="category" name="category" list="categories" maxLength={60} />
          <datalist id="categories">
            {[...new Set([...r.categories.map((c) => c.category), "Materials", "Rent", "Travel", "Software", "Wages", "Marketing", "Sales"])].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="note">Note</label>
          <input id="note" name="note" maxLength={300} />
        </div>
        <Submit>Record</Submit>
      </Form>
      {entries.length ? (
        <>
          <ul className="plain split-gap-sm">
            {entries.slice(0, 100).map((e) => (
              <li key={e.id}>
                <span>
                  <b>
                    {e.kind === "in" ? "In" : "Out"} {m(e.amount_cents)}
                  </b>
                  <span className="task-notes">
                    {calendarDay(e.day)}, {e.category}
                    {e.note && `. ${e.note}`}
                  </span>
                </span>
                {e.invoice_id ? (
                  <Link href={`/app/money/${e.invoice_id}`} className="textlink">
                    Invoice
                  </Link>
                ) : (
                  <Confirm action={removeRecord} fields={{ table: "entries", id: e.id }} sure="Delete this entry?">
                    Delete
                  </Confirm>
                )}
              </li>
            ))}
          </ul>
          <Download name="money.csv" text={csv} type="text/csv" />
        </>
      ) : (
        <p className="empty">Nothing recorded yet. You can attach a receipt or a bank export to a chat and ask ModelCorp to record it.</p>
      )}
    </div>
  );
}
