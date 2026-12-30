"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { currencies } from "@/config/money";
import { cash, invoiceName } from "@/config/money";
import { everyOptions } from "@/config/growth";
import type { Result } from "./actions";
import { canAutomate, repeatInvoice } from "./automation";
import { contactInput, entryInput, invoiceFromQuote, invoiceInput, issueInvoice, saveContacts, saveEntries, saveInvoice, saveTasks, setPaid, voidInvoice } from "./business";
import { setFinding } from "./checkup";
import { competitorInput, saveCompetitors } from "./competitors";
import { reportEvery, reportHours, type ReportEvery } from "@/config/report";
import { db, lockedOut, logActivity, logError, must, requireAccount } from "./db";
import { askForDomain, checkDomain, releaseDomains } from "./domains";
import { deleteFile } from "./files";
import { publish } from "./sites";

async function member() {
  const s = await requireAccount();
  if (lockedOut(s)) redirect("/app");
  return s;
}
const text = (f: FormData, name: string, max = 300) => String(f.get(name) ?? "").trim().slice(0, max);
const uuid = (f: FormData, name = "id") => z.uuid().parse(f.get(name));
const refresh = () => revalidatePath("/app", "layout");
/** Our own messages are written for people. Zod's aren't. */
const why = (e: unknown, fallback: string): Result => ({ error: e instanceof z.ZodError || !(e instanceof Error) ? fallback : e.message });

// ── Customers and tasks ───────────────────────────────────────────────
export async function saveContact(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const id = z.uuid().safeParse(f.get("id")).data;
  const parsed = contactInput.safeParse({ ...Object.fromEntries(["name", "email", "phone", "company", "stage"].map((k) => [k, text(f, k)])), address: text(f, "address", 400), notes: text(f, "notes", 8000), next_contact_on: text(f, "next_contact_on") || null });
  if (!parsed.success) return { error: "Check the name and the email address." };
  if (!id && parsed.data.email && (await must(db().from("contacts").select("id").eq("account_id", account.id).eq("email", parsed.data.email.toLowerCase()).limit(1))).length) return { error: "Someone with that email address is already on your list." };
  const { saved } = await saveContacts(account.id, [{ ...parsed.data, id }]);
  refresh();
  if (!id) redirect(`/app/customers/${saved[0].id}`);
  return { ok: "Saved." };
}

export async function addTask(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const title = text(f, "title", 200);
  if (!title) return { error: "Say what needs doing." };
  await saveTasks(account.id, [{ title, due_on: z.iso.date().safeParse(f.get("due_on")).data ?? null, customer_id: z.uuid().safeParse(f.get("customer_id")).data ?? null }]);
  refresh();
}

export async function finishTask(f: FormData) {
  const { account } = await member();
  await saveTasks(account.id, [{ id: uuid(f), done: f.get("done") !== "false" }]);
  refresh();
}

// ── Quotes, invoices and money ────────────────────────────────────────
export async function saveInvoiceForm(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  let id: string;
  try {
    const items = JSON.parse(text(f, "items", 60_000)) as unknown;
    const d = invoiceInput.parse({
      kind: f.get("kind"),
      customer_id: f.get("customer_id") || null,
      customer_name: text(f, "customer_name", 160),
      customer_email: text(f, "customer_email"),
      customer_address: text(f, "customer_address", 400),
      items,
      tax_percent: Number(text(f, "tax_percent") || 0),
      due_on: text(f, "due_on") || null,
      note: text(f, "note", 2000),
    });
    id = (await saveInvoice(account, { ...d, id: z.uuid().safeParse(f.get("id")).data })).id;
  } catch (e) {
    return why(e, "Every line needs a description, a quantity and a price.");
  }
  refresh();
  redirect(`/app/money/${id}`);
}

export async function changeInvoice(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const id = uuid(f);
  const to = z.enum(["issue", "paid", "unpaid", "void", "invoice"]).parse(f.get("to"));
  let next = id;
  try {
    if (to === "issue") {
      const i = await issueInvoice(account, id);
      await logActivity({ account_id: account.id, action: `${invoiceName(i)} was finished`, detail: `${i.customer_name}, ${cash(i.total_cents, i.currency)}`, outcome: "done" });
    } else if (to === "paid" || to === "unpaid") await setPaid(account, id, to === "paid", z.iso.date().safeParse(f.get("on")).data);
    else if (to === "invoice") next = (await invoiceFromQuote(account, id)).id;
    else await voidInvoice(account, id);
  } catch (e) {
    return why(e, "That didn't work. Try again.");
  }
  refresh();
  if (next !== id) redirect(`/app/money/${next}`);
}

export async function addEntry(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const d = entryInput.safeParse({ kind: f.get("kind"), day: f.get("day"), amount: Number(text(f, "amount").replace(/,/g, "")), category: text(f, "category", 60) || "Other", note: text(f, "note") });
  if (!d.success) return { error: "Enter an amount and a day." };
  try {
    await saveEntries(account.id, [d.data]);
  } catch (e) {
    return why(e, "Check the amount.");
  }
  refresh();
  return { ok: "Recorded." };
}

export async function saveBusiness(f: FormData) {
  const s = await member();
  if (s.role !== "owner") redirect("/app");
  await must(
    db()
      .from("accounts")
      .update({ currency: currencies.includes(text(f, "currency")) ? text(f, "currency") : "USD", business_details: text(f, "business_details", 1000), pay_details: text(f, "pay_details", 1000), email_updates: f.get("email_updates") === "on" })
      .eq("id", s.account.id)
      .select("id"),
  );
  revalidatePath("/app/settings");
}

const places = { contacts: "/app/customers", tasks: "/app/today", entries: "/app/money", invoices: "/app/money", files: "/app/documents", products: "/app/products" } as const;
export async function removeRecord(f: FormData) {
  const { account } = await member();
  const table = z.enum(Object.keys(places) as [keyof typeof places]).parse(f.get("table"));
  const id = uuid(f);
  if (table === "files") await deleteFile(account.id, id);
  else {
    let q = db().from(table).delete().eq("account_id", account.id).eq("id", id);
    // Sent invoices are kept, and money from an invoice goes only when the invoice is unmarked.
    if (table === "invoices") q = q.eq("status", "draft");
    if (table === "entries") q = q.is("invoice_id", null);
    await must(q.select("id"));
  }
  refresh();
  redirect(places[table]);
}

// ── Documents and websites ────────────────────────────────────────────
export async function editDocument(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const id = uuid(f);
  const content = String(f.get("content") ?? "").slice(0, 200_000);
  const title = text(f, "title", 120);
  if (!content.trim() || !title) return { error: "A document needs a title and some text." };
  await must(db().from("documents").update({ title, content }).eq("account_id", account.id).eq("id", id).select("id"));
  refresh();
  return { ok: "Saved." };
}

export async function restoreVersion(f: FormData) {
  const { account } = await member();
  const id = uuid(f);
  const v = await must(db().from("document_versions").select("content").eq("account_id", account.id).eq("document_id", id).eq("version", z.coerce.number().int().parse(f.get("version"))).single());
  await must(db().from("documents").update({ content: v.content }).eq("account_id", account.id).eq("id", id).select("id"));
  refresh();
}

export async function publishSite(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  try {
    const { slug } = await publish(account, uuid(f), text(f, "address", 48));
    await logActivity({ account_id: account.id, action: "Put a website online", detail: slug, outcome: "done" });
  } catch (e) {
    return why(e, "The website couldn't be published. Try again.");
  }
  refresh();
  return { ok: "Your website is online." };
}

export async function setDomain(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const id = uuid(f);
  try {
    if (f.get("do") === "ask") {
      await askForDomain(account, id, text(f, "domain"));
      refresh();
      return { ok: "Now add the two records below." };
    }
    const missing = await checkDomain(account, id);
    refresh();
    return missing ? { error: missing } : { ok: "Your domain works." };
  } catch (e) {
    if (e instanceof Error && /answered|fetch|timeout/i.test(e.message)) {
      await logError("domain", e, account.id);
      return { error: "We couldn't check that just now. Try again in a minute." };
    }
    return why(e, "That didn't work. Try again.");
  }
}

export async function removeDomain(f: FormData) {
  const { account } = await member();
  await releaseDomains(account.id, uuid(f));
  refresh();
}

export async function unpublish(f: FormData) {
  const { account } = await member();
  await releaseDomains(account.id, uuid(f));
  // A blocked site keeps its row, so that it can't simply be published again.
  const gone = await must(db().from("sites").delete().eq("account_id", account.id).eq("document_id", uuid(f)).eq("blocked", false).select("slug"));
  if (gone[0]) await logActivity({ account_id: account.id, action: "Took a website offline", detail: gone[0].slug, outcome: "done" });
  refresh();
}

// ── Check-up ──────────────────────────────────────────────────────────
export async function workOnFinding(f: FormData) {
  const { account } = await member();
  const { request, title } = await setFinding(account, uuid(f), "working");
  redirect(`/app?ask=${encodeURIComponent(`${request}\n\nThis is about "${title}" on my Check-up page.`)}`);
}

export async function closeFinding(f: FormData) {
  const { account } = await member();
  await setFinding(account, uuid(f), z.enum(["done", "dismissed"]).parse(f.get("status")));
  refresh();
}

// ── The regular report and competitors ────────────────────────────────
export async function saveReportTime(_: Result, f: FormData): Promise<Result> {
  const { account, role } = await member();
  if (role !== "owner") return { error: "Only the owner can change this." };
  const d = z.object({ report_every: z.enum(Object.keys(reportEvery) as [ReportEvery]), report_hour: z.coerce.number().refine((h) => reportHours.includes(h)) }).safeParse({ report_every: f.get("every"), report_hour: f.get("hour") });
  if (!d.success) return { error: "Choose how often and what time." };
  await must(db().from("accounts").update(d.data).eq("id", account.id).select("id"));
  refresh();
  return { ok: d.data.report_every === "off" ? "It's off." : "Saved." };
}

export async function addCompetitor(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const site = text(f, "website", 500);
  try {
    await saveCompetitors(account, [competitorInput.parse({ name: text(f, "name", 120), website: site && !/^https?:\/\//i.test(site) ? `https://${site}` : site, notes: "" })].map(({ notes: _n, ...c }) => c));
  } catch (e) {
    return why(e, "Check the name and the web address.");
  }
  refresh();
  return { ok: "Saved." };
}

export async function removeCompetitor(f: FormData) {
  const { account } = await member();
  await must(db().from("competitors").delete().eq("account_id", account.id).eq("id", uuid(f)).select("id"));
  refresh();
}

// ── By itself ─────────────────────────────────────────────────────────
export async function addRepeat(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  try {
    const d = z.object({ every: z.enum(everyOptions), first_on: z.iso.date(), days_to_pay: z.coerce.number().int().min(0).max(120) }).parse({ every: f.get("every"), first_on: f.get("first_on"), days_to_pay: f.get("days_to_pay") });
    await repeatInvoice(account, uuid(f), { ...d, send: f.get("send") === "on" });
  } catch (e) {
    return why(e, "Choose how often, a first date and the days to pay, up to 120.");
  }
  refresh();
  return { ok: "It will repeat. You can stop it on the Money page." };
}

export async function toggleRepeat(f: FormData) {
  const { account } = await member();
  await must(db().from("repeats").update({ enabled: f.get("enabled") === "true" }).eq("account_id", account.id).eq("id", uuid(f)).select("id"));
  refresh();
}

export async function removeRepeat(f: FormData) {
  const { account } = await member();
  await must(db().from("repeats").delete().eq("account_id", account.id).eq("id", uuid(f)).select("id"));
  refresh();
}

export async function toggleReminders(f: FormData) {
  const { account } = await member();
  await must(db().from("invoices").update({ remind: f.get("remind") === "true" }).eq("account_id", account.id).eq("id", uuid(f)).select("id"));
  refresh();
}

/** Only places people know for reviews, so that nobody can send others to a page of their own in our name. */
const reviewPlaces = /^(g\.page|maps\.app\.goo\.gl|(www\.|maps\.|search\.)?google\.[a-z.]{2,6}|(www\.|m\.)?facebook\.com|(www\.)?tripadvisor\.[a-z.]{2,6}|([a-z]{2}\.|www\.)?trustpilot\.com|(www\.)?houzz\.com|(www\.)?bbb\.org|(www\.)?angi\.com|(www\.)?thumbtack\.com)$/;

export async function saveFollowUps(_: Result, f: FormData): Promise<Result> {
  const { account, role } = await member();
  if (role !== "owner") return { error: "Only the owner can change this." };
  const auto_remind = f.get("auto_remind") === "on";
  const text_reminders = f.get("text_reminders") === "on";
  const ask = f.get("reviews") === "on";
  const link = text(f, "review_link", 500);
  if ((auto_remind || text_reminders || ask) && !canAutomate(account)) return { error: "Automatic follow-ups are part of Pro and Business." };
  if (ask && !link) return { error: "Paste the link where people can write you a review." };
  if (link) {
    let u: URL | null = null;
    try {
      u = new URL(link);
    } catch {}
    if (u?.hostname.endsWith("yelp.com")) return { error: "Yelp doesn't allow businesses to ask for reviews, so we can't send that link." };
    if (u?.protocol !== "https:" || !reviewPlaces.test(u.hostname) || u.username) return { error: "Use your own review link on Google, Facebook, Tripadvisor, Trustpilot, Houzz, Angi, Thumbtack or the BBB." };
  }
  await must(db().from("accounts").update({ auto_remind, text_reminders, review_link: link, review_since: ask ? (account.review_since ?? new Date().toISOString()) : null }).eq("id", account.id).select("id"));
  await logActivity({ account_id: account.id, action: "Changed the automatic follow-ups", detail: [auto_remind && "invoice reminders", ask && "review requests", text_reminders && "text reminders"].filter(Boolean).join(", ") || "all off", outcome: "done" });
  refresh();
  return { ok: "Saved." };
}

// ── Small apps ────────────────────────────────────────────────────────
export async function loadApp(id: string) {
  const { account } = await member();
  const row = await must(db().from("app_data").select("data").eq("account_id", account.id).eq("document_id", z.uuid().parse(id)).maybeSingle());
  return { value: (row as { data: unknown } | null)?.data ?? null };
}

export async function saveApp(id: string, json: string): Promise<{ error?: string; value?: true }> {
  const { account } = await member();
  if (json.length > 250_000) return { error: "That's too much to save." };
  const d = await must(db().from("documents").select("id").eq("account_id", account.id).eq("id", z.uuid().parse(id)).eq("kind", "app").maybeSingle());
  if (!d) return { error: "This app was deleted." };
  await must(db().from("app_data").upsert({ document_id: id, account_id: account.id, data: JSON.parse(json), updated_at: new Date().toISOString() }).select("document_id"));
  return { value: true };
}
