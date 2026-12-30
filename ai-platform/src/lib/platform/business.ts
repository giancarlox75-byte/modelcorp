import "server-only";
import { z } from "zod";
import { cash, invoiceName, toCents, totals, type Item } from "@/config/money";
import { today } from "./clock";
import { db, logActivity, must, type Account } from "./db";
import { siteUrl } from "./env";
import { closeCheckout } from "./payments";

/** Customers, tasks, quotes, invoices and money. Used by the pages and by the AI's tools, so both follow the same rules. */

export type Contact = { id: string; name: string; email: string; phone: string; company: string; address: string; stage: "lead" | "customer" | "past" | "other"; notes: string; next_contact_on: string | null; source: string; created_at: string; updated_at: string };
export type Task = { id: string; title: string; notes: string; due_on: string | null; done: boolean; source: string; contact_id: string | null };
export type Invoice = {
  id: string; account_id: string; contact_id: string | null; kind: "quote" | "invoice"; number: number; status: "draft" | "sent" | "accepted" | "paid" | "void";
  customer_name: string; customer_email: string; customer_address: string; currency: string; items: Item[]; tax_percent: number; total_cents: number;
  note: string; issued_on: string | null; due_on: string | null; token: string; created_at: string; checkout_id: string | null; remind: boolean; reminders: number; repeat_id: string | null;
};
export type Report = { in_cents: number; out_cents: number; months: { month: string; in_cents: number; out_cents: number }[]; categories: { kind: "in" | "out"; category: string; cents: number }[] };
export type Summary = {
  customers: Record<string, number>;
  open_tasks: number;
  tasks: (Omit<Task, "done"> & { customer: string | null })[];
  get_back_to: Pick<Contact, "id" | "name" | "company" | "stage" | "next_contact_on">[];
  unpaid_invoices: (Pick<Invoice, "id" | "number" | "customer_name" | "total_cents" | "currency" | "due_on"> & { overdue: boolean })[];
  open_quotes: Pick<Invoice, "id" | "number" | "customer_name" | "total_cents" | "currency" | "issued_on">[];
  this_month: Report;
};

export const summary = async (a: Account) => (await must(db().rpc("business_summary", { account: a.id, today: today(a) }))) as Summary;
export const report = async (a: Account, from: string, to: string) => (await must(db().rpc("money_report", { account: a.id, from_day: from, to_day: to }))) as Report;
export const findContacts = async (a: Account, words = "", stage: string | null = null, max = 50) => (await must(db().rpc("find_contacts", { account: a.id, words, only_stage: stage, max_rows: max }))) as Contact[];

const day = z.iso.date();
export const contactInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.union([z.email().max(254), z.literal("")]),
  phone: z.string().max(60),
  company: z.string().max(120),
  address: z.string().max(400),
  stage: z.enum(["lead", "customer", "past", "other"]),
  notes: z.string().max(8000),
  next_contact_on: day.nullable().describe("When to get back to them"),
});
export type ContactInput = Partial<z.infer<typeof contactInput>> & { id?: string };

/** Adds or changes customers. Someone new whose email is already here is updated instead of added twice. */
export async function saveContacts(account_id: string, list: ContactInput[], source = "") {
  const ids = list.flatMap((c) => c.id ?? []);
  const emails = [...new Set(list.flatMap((c) => (c.email ? [c.email.toLowerCase()] : [])))];
  const known = new Map<string, Record<string, unknown>>();
  if (ids.length) for (const c of await must(db().from("contacts").select("*").eq("account_id", account_id).in("id", ids))) known.set(c.id, c);
  const byEmail = new Map<string, string>();
  if (emails.length)
    for (const c of await must(db().from("contacts").select("*").eq("account_id", account_id).in("email", emails))) {
      known.set(c.id, c);
      byEmail.set(c.email, c.id);
    }
  const blank = { email: "", phone: "", company: "", address: "", stage: "lead", notes: "", next_contact_on: null, source };
  const rows = new Map<string, Record<string, unknown>>();
  for (const { id: given, ...c } of list) {
    if (given && !known.has(given)) throw new Error("There's no customer with that id.");
    const email = c.email?.toLowerCase();
    const id = given ?? (email ? byEmail.get(email) : undefined) ?? crypto.randomUUID();
    const old = rows.get(id) ?? known.get(id);
    if (!old && !c.name) throw new Error("A new customer needs a name.");
    const changes = Object.fromEntries(Object.entries({ ...c, email }).filter(([, v]) => v !== undefined));
    rows.set(id, { ...blank, created_at: new Date().toISOString(), ...old, ...changes, id, account_id, updated_at: new Date().toISOString() });
    if (email) byEmail.set(email, id);
  }
  const saved = await must(db().from("contacts").upsert([...rows.values()]).select("id, name, email"));
  return { saved, added: saved.filter((s) => !known.has(s.id)).length };
}

export const taskInput = z.object({ title: z.string().trim().min(1).max(200), notes: z.string().max(4000), due_on: day.nullable(), done: z.boolean(), customer_id: z.uuid().nullable() });
export async function saveTasks(account_id: string, list: (Partial<z.infer<typeof taskInput>> & { id?: string })[]) {
  const people = [...new Set(list.flatMap((t) => t.customer_id ?? []))];
  if (people.length && (await must(db().from("contacts").select("id").eq("account_id", account_id).in("id", people))).length !== people.length) throw new Error("There's no customer with that id.");
  const out = [];
  for (const { id, customer_id, ...t } of list) {
    const row = { ...t, ...(customer_id === undefined ? {} : { contact_id: customer_id }), updated_at: new Date().toISOString() };
    if (!id && !t.title) throw new Error("A new task needs a title.");
    const q = id ? db().from("tasks").update(row).eq("account_id", account_id).eq("id", id) : db().from("tasks").insert({ ...row, account_id });
    out.push(await must(q.select("id, title, due_on, done").single()));
  }
  return out;
}

export const invoiceInput = z.object({
  kind: z.enum(["quote", "invoice"]),
  customer_id: z.uuid().nullable(),
  customer_name: z.string().trim().max(160),
  customer_email: z.union([z.email().max(254), z.literal("")]),
  customer_address: z.string().max(400),
  items: z.array(z.object({ description: z.string().trim().min(1).max(400), quantity: z.number().positive().max(1e6), unit_price: z.number().min(0).max(1e7) })).min(1).max(100),
  tax_percent: z.number().min(0).max(100),
  due_on: day.nullable().describe("When an invoice must be paid, or until when a quote holds"),
  note: z.string().max(2000).describe("Printed at the bottom"),
});

/** Makes a draft, or changes one. Once sent, a quote or invoice is fixed. */
export async function saveInvoice(a: Account, input: Partial<z.infer<typeof invoiceInput>> & { id?: string }): Promise<Invoice> {
  const { id, customer_id, items, ...rest } = input;
  const old = id ? await getInvoice(a.id, id) : null;
  if (id && !old) throw new Error("There's no quote or invoice with that id.");
  if (old && old.status !== "draft") throw new Error("It was already sent, so it can't be changed. Void it and make a new one.");
  const person = customer_id ? ((await must(db().from("contacts").select("*").eq("account_id", a.id).eq("id", customer_id).maybeSingle())) as Contact | null) : null;
  if (customer_id && !person) throw new Error("There's no customer with that id.");
  const row = {
    kind: old?.kind ?? rest.kind ?? "invoice",
    contact_id: customer_id === undefined ? (old?.contact_id ?? null) : customer_id,
    customer_name: rest.customer_name || (person ? person.company || person.name : old?.customer_name) || "",
    customer_email: rest.customer_email || person?.email || old?.customer_email || "",
    customer_address: rest.customer_address || person?.address || old?.customer_address || "",
    currency: old?.currency ?? a.currency,
    items: items?.map((i) => ({ description: i.description, quantity: i.quantity, unit_cents: toCents(i.unit_price) })) ?? old?.items ?? [],
    tax_percent: rest.tax_percent ?? Number(old?.tax_percent ?? 0),
    due_on: rest.due_on === undefined ? (old?.due_on ?? null) : rest.due_on,
    note: rest.note ?? old?.note ?? "",
    updated_at: new Date().toISOString(),
  };
  if (!row.customer_name) throw new Error("Say who it's for.");
  if (!row.items.length) throw new Error("Add at least one line.");
  const total_cents = totals(row.items, row.tax_percent).total;
  const q = old ? db().from("invoices").update({ ...row, total_cents }).eq("account_id", a.id).eq("id", old.id).eq("status", "draft") : db().from("invoices").insert({ ...row, total_cents, account_id: a.id, number: 0 });
  return (await must(q.select("*").single())) as Invoice;
}

export const getInvoice = async (account_id: string, id: string) => (await must(db().from("invoices").select("*").eq("account_id", account_id).eq("id", id).maybeSingle())) as Invoice | null;
export const invoiceLink = (i: Pick<Invoice, "token">) => `${siteUrl()}/i/${i.token}`;

/** Turns a draft into the real thing: fixes it, dates it and opens its private link. */
export async function issueInvoice(a: Account, id: string) {
  const old = await getInvoice(a.id, id);
  if (!old || old.status !== "draft") throw new Error("Only a draft can be sent.");
  const row = { status: "sent", issued_on: today(a), due_on: old.due_on ?? today(a, old.kind === "quote" ? 30 : 14), updated_at: new Date().toISOString() };
  const i = (await must(db().from("invoices").update(row).eq("account_id", a.id).eq("id", id).eq("status", "draft").select("*").single())) as Invoice;
  if (i.kind === "invoice" && i.contact_id) await must(db().from("contacts").update({ stage: "customer" }).eq("account_id", a.id).eq("id", i.contact_id).eq("stage", "lead").select("id"));
  return i;
}

export async function setPaid(a: Account, id: string, paid: boolean, on = today(a)) {
  const i = await getInvoice(a.id, id);
  if (paid && i?.status === "sent") await closeCheckout(a, i);
  if (!(await must(db().rpc("pay_invoice", { account: a.id, invoice: id, paid, on_day: on })))) throw new Error(paid ? "Only a sent invoice can be marked paid." : "That invoice isn't marked paid, or it was paid by card. A card payment is taken back with a refund in Stripe.");
}

/** Cancels a quote or invoice. It stays in the records. */
export async function voidInvoice(a: Account, id: string) {
  const i = await getInvoice(a.id, id);
  if (!i || !["sent", "accepted"].includes(i.status)) throw new Error("Only a sent quote or invoice can be cancelled.");
  await closeCheckout(a, i);
  await must(db().from("invoices").update({ status: "void" }).eq("account_id", a.id).eq("id", id).in("status", ["sent", "accepted"]).select("id"));
}

/** The invoice that follows a quote, as a draft with the same lines. */
export async function invoiceFromQuote(a: Account, id: string) {
  const q = await getInvoice(a.id, id);
  if (!q || q.kind !== "quote" || q.status === "void") throw new Error("There's no such quote.");
  const { contact_id, customer_name, customer_email, customer_address, currency, items, tax_percent, total_cents, note } = q;
  return (await must(db().from("invoices").insert({ account_id: a.id, kind: "invoice", number: 0, contact_id, customer_name, customer_email, customer_address, currency, items, tax_percent, total_cents, note }).select("*").single())) as Invoice;
}

/** The customer of our customer pressed Accept on a quote. A day's grace covers time zones. */
export async function acceptQuote(token: string) {
  const [q] = (await must(db().from("invoices").update({ status: "accepted", updated_at: new Date().toISOString() }).eq("token", token).eq("kind", "quote").eq("status", "sent").or(`due_on.is.null,due_on.gte.${new Date(Date.now() - 864e5).toISOString().slice(0, 10)}`).select("*"))) as Invoice[];
  if (!q) return null;
  await must(db().from("tasks").insert({ account_id: q.account_id, contact_id: q.contact_id, title: `${q.customer_name} accepted ${invoiceName(q).toLowerCase()} for ${cash(q.total_cents, q.currency)}. Plan the work and send the invoice.`.slice(0, 200), source: "quote" }).select("id"));
  await logActivity({ account_id: q.account_id, action: `${invoiceName(q)} was accepted`, detail: `${q.customer_name}, ${cash(q.total_cents, q.currency)}`, outcome: "done" });
  return q;
}

export const entryInput = z.object({ kind: z.enum(["in", "out"]), day, amount: z.number().positive().max(1e9), category: z.string().trim().min(1).max(60), note: z.string().max(300) });
export async function saveEntries(account_id: string, list: (Pick<z.infer<typeof entryInput>, "kind" | "day" | "amount"> & { category?: string; note?: string })[]) {
  const rows = list.map(({ amount, ...e }) => ({ category: "Other", note: "", ...e, account_id, amount_cents: toCents(amount) }));
  if (rows.some((r) => r.amount_cents < 1)) throw new Error("Amounts must be at least 0.01.");
  return must(db().from("entries").insert(rows).select("id, kind, day, category"));
}
