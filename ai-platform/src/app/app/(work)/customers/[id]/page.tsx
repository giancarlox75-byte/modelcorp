import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ContactForm } from "@/components/app/ContactForm";
import { Confirm, Form, Submit } from "@/components/app/Forms";
import { cash, invoiceName } from "@/config/money";
import type { Contact, Invoice, Task } from "@/lib/platform/business";
import { addTask, finishTask, removeRecord } from "@/lib/platform/business-actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";

export const metadata = { title: "Customer" };

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const c = (await must(db().from("contacts").select("*").eq("account_id", account.id).eq("id", id).maybeSingle())) as Contact | null;
  if (!c) notFound();
  const [tasks, invoices] = await Promise.all([
    must(db().from("tasks").select("*").eq("account_id", account.id).eq("contact_id", id).order("done").order("due_on").limit(50)) as Promise<Task[]>,
    must(db().from("invoices").select("*").eq("account_id", account.id).eq("contact_id", id).order("created_at", { ascending: false }).limit(50)) as Promise<Invoice[]>,
  ]);
  const ask = (t: string) => `/app?ask=${encodeURIComponent(t)}`;
  const label = c.email ? `${c.name} (${c.email})` : c.name;
  return (
    <div className="app-page">
      <h1>{c.name}</h1>
      <div className="btns">
        <Link href={ask(`Write to ${label}. Look at what we know about them first.`)} className="btn btn-solid btn-sm">
          Write to them
        </Link>
        <Link href={`/app/money/new?kind=quote&customer=${id}`} className="btn btn-line btn-sm">
          New quote
        </Link>
        <Link href={`/app/money/new?kind=invoice&customer=${id}`} className="btn btn-line btn-sm">
          New invoice
        </Link>
      </div>
      <h2>Tasks</h2>
      {tasks.length > 0 && (
        <ul className="plain tasks">
          {tasks.map((t) => (
            <li key={t.id} data-done={t.done || undefined}>
              <form action={finishTask} className="done">
                <input type="hidden" name="id" value={t.id} />
                <input type="hidden" name="done" value={String(!t.done)} />
                <Submit wait="Saving">{t.done ? "Reopen" : "Done"}</Submit>
              </form>
              <span>
                <b>{t.title}</b>
                {t.notes && <span className="task-notes">{t.notes}</span>}
              </span>
              <span>{t.due_on && calendarDay(t.due_on)}</span>
            </li>
          ))}
        </ul>
      )}
      <Form action={addTask} className="inline">
        <input type="hidden" name="customer_id" value={id} />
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
      <h2>Quotes and invoices</h2>
      {invoices.length ? (
        <ul className="list">
          {invoices.map((i) => (
            <li key={i.id}>
              <Link href={`/app/money/${i.id}`}>
                <b>
                  {invoiceName(i)}, {cash(i.total_cents, i.currency)}
                </b>
                <span>{i.status}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">None yet.</p>
      )}
      <h2>Details</h2>
      <ContactForm c={c} key={c.updated_at} />
      <div className="doc-foot">
        <Confirm action={removeRecord} fields={{ table: "contacts", id }} sure="Delete this person? Their quotes and invoices are kept.">
          Delete
        </Confirm>
      </div>
    </div>
  );
}
