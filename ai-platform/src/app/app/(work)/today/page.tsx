import Link from "next/link";
import { Form, Submit } from "@/components/app/Forms";
import { cash, invoiceName } from "@/config/money";
import { lasts } from "@/config/products";
import { reportNames } from "@/config/report";
import { products } from "@/lib/platform/products";
import { summary } from "@/lib/platform/business";
import { addTask, finishTask } from "@/lib/platform/business-actions";
import { hideSteps } from "@/lib/platform/actions";
import { firstSteps } from "@/lib/platform/first-steps";
import { requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";
import { bookingsBetween } from "@/lib/platform/booking";
import { addDays, clock, local, moment, today } from "@/lib/platform/clock";

export const metadata = { title: "Today" };

export default async function Today() {
  const { account, role } = await requireAccount();
  const zone = account.booking_timezone;
  const day = local(Date.now(), zone).day;
  const [s, stock, first, bookings] = await Promise.all([summary(account), products(account), firstSteps(account), bookingsBetween(account, moment(day, "00:00", zone) ?? Date.now(), moment(addDays(day, 1), "00:00", zone) ?? Date.now() + 864e5)]);
  const now = today(account);
  const order = stock.filter((p) => lasts(p, now)?.now);
  const when = (d: string | null) => (!d ? "" : d < now ? `Late, ${calendarDay(d)}` : d === now ? "Today" : calendarDay(d));
  return (
    <div className="app-page">
      <h1>Today</h1>
      <p className="lead">What needs you, from your tasks, customers and invoices.</p>
      <Link href={`/app?ask=${encodeURIComponent("Look at my business today. What should I do first, and what can you do for me?")}`} className="btn btn-solid btn-sm">
        Ask what to do first
      </Link>
      <Link href="/app/today/report" className="textlink checkup-again">
        {account.report_every === "off" ? "Get a morning report" : reportNames[account.report_every]}
      </Link>

      {first && (
        <section className="first-steps">
          <h2>First steps</h2>
          <p className="empty">
            {first.done} of {first.list.length} done. Each one ticks itself off.
          </p>
          <ol className="plain">
            {first.list.map((x) => (
              <li key={x.title} data-done={x.done || undefined}>
                <i className={`mark mark-${x.done ? "available" : "planned"}`} aria-hidden />
                <span>
                  {x.done ? (
                    <>
                      <b>{x.title}</b> <span className="sr">Done</span>
                    </>
                  ) : (
                    <Link href={x.href}>
                      <b>{x.title}</b>
                    </Link>
                  )}
                  {!x.done && <span className="task-notes">{x.about}</span>}
                </span>
              </li>
            ))}
          </ol>
          {role === "owner" && (
            <form action={hideSteps}>
              <Submit wait="Hiding">Hide these</Submit>
            </form>
          )}
        </section>
      )}

      {bookings.length > 0 && (
        <>
          <h2>Booked today</h2>
          <ul className="list">
            {bookings.map((b) => (
              <li key={b.id}>
                <Link href={b.contact_id ? `/app/customers/${b.contact_id}` : "/app/bookings"}>
                  <b>{[b.title, b.name].filter(Boolean).join(", ")}</b>
                  <span>
                    {clock(b.starts_at, zone)} to {clock(b.ends_at, zone)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>Tasks</h2>
      {s.tasks.length ? (
        <ul className="plain tasks">
          {s.tasks.map((t) => (
            <li key={t.id}>
              <form action={finishTask} className="done">
                <input type="hidden" name="id" value={t.id} />
                <Submit wait="Saving">Done</Submit>
              </form>
              <span>
                <b>{t.title}</b>
                {t.notes && <span className="task-notes">{t.notes}</span>}
              </span>
              <span>
                {t.contact_id && (
                  <Link href={`/app/customers/${t.contact_id}`} className="textlink">
                    {t.customer}
                  </Link>
                )}{" "}
                {when(t.due_on)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing to do. Add a task, or ask in a chat: &ldquo;Remind me to call Ana on Friday.&rdquo;</p>
      )}
      {s.open_tasks > s.tasks.length && <p className="empty">Showing the first {s.tasks.length} of {s.open_tasks}.</p>}
      <Form action={addTask} className="inline">
        <div className="field">
          <label htmlFor="title">New task</label>
          <input id="title" name="title" required maxLength={200} />
        </div>
        <div className="field field-short">
          <label htmlFor="due_on">Due</label>
          <input id="due_on" name="due_on" type="date" />
        </div>
        <Submit>Add</Submit>
      </Form>

      {order.length > 0 && (
        <>
          <h2>Time to reorder</h2>
          <ul className="list">
            {order.map((p) => (
              <li key={p.id}>
                <Link href={`/app/products/${p.id}`}>
                  <b>{p.name}</b>
                  <span>Lasts until about {calendarDay(lasts(p, now)!.out_on)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {s.get_back_to.length > 0 && (
        <>
          <h2>Get back to</h2>
          <ul className="list">
            {s.get_back_to.map((c) => (
              <li key={c.id}>
                <Link href={`/app/customers/${c.id}`}>
                  <b>{c.name}</b>
                  <span>{when(c.next_contact_on)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {s.unpaid_invoices.length > 0 && (
        <>
          <h2>Waiting to be paid</h2>
          <ul className="list">
            {s.unpaid_invoices.map((i) => (
              <li key={i.id}>
                <Link href={`/app/money/${i.id}`}>
                  <b>
                    {i.customer_name}, {cash(i.total_cents, i.currency)}
                  </b>
                  <span>
                    {invoiceName({ kind: "invoice", number: i.number })}. {i.overdue ? "Late" : "Due"} {i.due_on && calendarDay(i.due_on)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {s.open_quotes.length > 0 && (
        <>
          <h2>Quotes without an answer</h2>
          <ul className="list">
            {s.open_quotes.map((i) => (
              <li key={i.id}>
                <Link href={`/app/money/${i.id}`}>
                  <b>
                    {i.customer_name}, {cash(i.total_cents, i.currency)}
                  </b>
                  <span>Sent {i.issued_on && calendarDay(i.issued_on)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
