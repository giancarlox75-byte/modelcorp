import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cash, invoiceName } from "@/config/money";
import { getPlan } from "@/config/plans";
import type { Every } from "@/config/growth";
import { getInvoice, invoiceLink, issueInvoice, type Invoice } from "./business";
import { today } from "./clock";
import { db, logActivity, logError, must, type Account } from "./db";
import { notify, plain, sendEmail } from "./email";
import { setup, siteUrl } from "./env";
import { calendarDay } from "./format";
import { takesCards } from "./payments";
import { credits, recordFlat } from "./usage";

/** Things that happen by themselves once the owner has switched them on: repeat invoices, reminders, review requests and texts. */
export type Repeat = { id: string; customer_name: string; customer_email: string; currency: string; total_cents: number; every: Every; next_on: string; days_to_pay: number; send: boolean; enabled: boolean };
export const canAutomate = (a: Pick<Account, "plan">) => getPlan(a.plan)!.price.monthly > 0;

/** Copies a finished invoice's lines and customer. A later change to the invoice doesn't change what repeats. */
export async function repeatInvoice(a: Account, id: string, d: { every: Every; first_on: string; days_to_pay: number; send: boolean }) {
  const i = await getInvoice(a.id, id);
  if (!i || i.kind !== "invoice" || i.status === "void") throw new Error("Choose an invoice to repeat.");
  if (d.first_on < today(a)) throw new Error("The first date can't be in the past.");
  if (d.first_on > today(a, 400)) throw new Error("Choose a first date within the next year.");
  if (d.send && !canAutomate(a)) throw new Error("Sending by itself is part of Pro and Business. Without it, each invoice waits for you as a draft.");
  if (d.send && !setup().email) throw new Error("Emails from ModelCorp aren't switched on yet, so it can only wait for you as a draft.");
  if (d.send && !i.customer_email) throw new Error("This invoice has no email address to send to.");
  const { count, error } = await db().from("repeats").select("id", { count: "exact", head: true }).eq("account_id", a.id);
  if (error) throw new Error("That didn't work. Try again.");
  if ((count ?? 0) >= 200) throw new Error("There are already 200 repeat invoices. Remove one first.");
  const { contact_id, customer_name, customer_email, customer_address, currency, items, tax_percent, total_cents, note } = i;
  const r = (await must(db().from("repeats").insert({ account_id: a.id, contact_id, customer_name, customer_email, customer_address, currency, items, tax_percent, total_cents, note, ...d, next_on: d.first_on }).select("*").single())) as Repeat;
  await logActivity({ account_id: a.id, action: "Set up a repeat invoice", detail: `${customer_name}, ${cash(total_cents, currency)} every ${d.every}`, outcome: "done" });
  return r;
}
export const repeatsOf = async (account_id: string) => (await must(db().from("repeats").select("id, customer_name, customer_email, currency, total_cents, every, next_on, days_to_pay, send, enabled").eq("account_id", account_id).order("next_on").limit(200))) as Repeat[];

// ── Mail to our customers' customers ──────────────────────────────────
const sign = (s: string) => createHmac("sha256", process.env.ENCRYPTION_KEY!).update(`stop:${s}`).digest("base64url").slice(0, 32);
/** A link that needs no sign-in and can't be made up for someone else. */
export function stopToken(account_id: string, email: string) {
  const s = Buffer.from(`${account_id} ${email.toLowerCase()}`).toString("base64url");
  return `${s}.${sign(s)}`;
}
export function readStop(token: string) {
  const [s, mac] = token.split(".");
  const good = Buffer.from(sign(s ?? ""));
  const given = Buffer.from(mac ?? "");
  if (given.length !== good.length || !timingSafeEqual(given, good)) return null;
  const [account_id, email] = Buffer.from(s, "base64url").toString("utf8").split(" ");
  return { account_id, email };
}

/** Where an answer goes: straight to the owner, not to us. */
export async function ownerEmail(account_id: string) {
  const rows = await must(db().from("members").select("email").eq("account_id", account_id).eq("role", "owner").limit(1));
  return rows[0]?.email as string | undefined;
}

async function write(a: Account, kind: "invoice" | "reminder" | "review", to: string, subject: string, text: string) {
  const email = to.toLowerCase();
  const [stopped, reply, sent] = await Promise.all([
    must(db().from("mail_stops").select("email").eq("account_id", a.id).eq("email", email)),
    ownerEmail(a.id),
    db().from("outbox").select("id", { count: "exact", head: true }).eq("account_id", a.id).gt("created_at", new Date(Date.now() - 864e5).toISOString()),
  ]);
  if (stopped.length || (sent.count ?? 200) >= 200) return false;
  const stop = `${siteUrl()}/stop/${stopToken(a.id, email)}`;
  const ok = await sendEmail(to, subject, `${text}\n\n${plain(a.name)}\n\n--\nSent for ${plain(a.name)} by ModelCorp. Reply to this email to reach them.\nDon't want emails from them? ${stop}`, { reply, stop });
  if (ok) await must(db().from("outbox").insert({ account_id: a.id, kind, recipient: email }).select("id"));
  return ok;
}

const facts = (a: Account, i: Invoice) => `${invoiceName(i)}\n${cash(i.total_cents, i.currency)}${i.due_on ? `, due ${calendarDay(i.due_on)}` : ""}\n\nSee it${takesCards(a) ? " and pay by card" : " and how to pay"}: ${invoiceLink(i)}`;

export const emailInvoice = (a: Account, i: Invoice) =>
  write(a, "invoice", i.customer_email, `${invoiceName(i)} from ${plain(a.name)}`, `Hello,\n\nHere is your invoice from ${plain(a.name)}.\n\n${facts(a, i)}\n\nThank you.`);

const chase = [
  (a: Account) => `This is a friendly reminder that an invoice from ${plain(a.name)} has passed its due date. If you've just paid it, please ignore this.`,
  (a: Account) => `An invoice from ${plain(a.name)} has been due for a week and still shows as unpaid. If something is wrong with it, reply and say so.`,
  (a: Account) => `An invoice from ${plain(a.name)} is two weeks past its due date. Please pay it, or reply to agree on a date. This is the last automatic reminder.`,
];

const account = async (id: string) => (await must(db().from("accounts").select("*").eq("id", id).single())) as Account;
/** One failure must not stop the rest. */
const each = async <T,>(list: T[], what: string, f: (x: T) => Promise<unknown>) => {
  for (const x of list) await f(x).catch((e) => logError(what, e));
};

/** Called by the scheduler. */
export async function runAutomations() {
  const due = (await must(db().rpc("due_repeats", { max_rows: 15 }))) as { id: string; account_id: string }[];
  await each(due, "repeat invoice", async (r) => {
    const a = await account(r.account_id);
    const id = (await db().rpc("run_repeat", { repeat: r.id, today: today(a) })).data as string | null;
    if (!id) return;
    const [{ send }, draft] = await Promise.all([must(db().from("repeats").select("send").eq("id", r.id).single()), getInvoice(a.id, id)]);
    const who = `${draft!.customer_name}, ${cash(draft!.total_cents, draft!.currency)}`;
    if (send && canAutomate(a) && setup().email) {
      const i = await issueInvoice(a, id);
      const ok = await emailInvoice(a, i);
      await logActivity({ account_id: a.id, action: ok ? `${invoiceName(i)} was sent` : `${invoiceName(i)} was finished, but not emailed`, detail: who, outcome: ok ? "done" : "failed" });
      if (!ok) await notify(a.id, `${invoiceName(i)} wasn't emailed`, `The repeat invoice for ${who} is ready, but the email couldn't be sent. Send its link yourself:\n${siteUrl()}/app/money/${i.id}`);
    } else {
      await logActivity({ account_id: a.id, action: "A repeat invoice is ready", detail: who, outcome: "done" });
      await notify(a.id, `Invoice ready: ${draft!.customer_name}`, `Your repeat invoice for ${who} is waiting as a draft. Check it and finish it:\n${siteUrl()}/app/money/${id}`);
    }
  });
  if (!setup().email) return;

  const late = (await must(db().rpc("claim_reminders", { max_rows: 15 }))) as Invoice[];
  await each(late, "invoice reminder", async (i) => {
    const a = await account(i.account_id);
    const n = i.reminders;
    const ok = await write(a, "reminder", i.customer_email, `${n === 1 ? "Reminder" : n === 2 ? "Second reminder" : "Last reminder"}: ${invoiceName(i)} from ${plain(a.name)}`, `Hello,\n\n${chase[n - 1](a)}\n\n${facts(a, i)}\n\nThank you.`);
    await logActivity({ account_id: a.id, action: ok ? `Sent reminder ${n} of 3 for ${invoiceName(i).toLowerCase()}` : `A reminder for ${invoiceName(i).toLowerCase()} couldn't be sent`, detail: `${i.customer_name}, ${i.customer_email}`, outcome: ok ? "done" : "failed" });
  });

  const paid = (await must(db().rpc("claim_reviews", { max_rows: 15 }))) as Invoice[];
  await each(paid, "review request", async (i) => {
    const a = await account(i.account_id);
    const ok = await write(a, "review", i.customer_email, `How did ${plain(a.name)} do?`, `Hello,\n\nThank you for choosing ${plain(a.name)}. Would you share your honest opinion, good or bad? It helps other people decide, and it helps them improve.\n\nWrite a review: ${a.review_link}`);
    if (ok) await logActivity({ account_id: a.id, action: "Asked for a review", detail: `${i.customer_name}, ${i.customer_email}`, outcome: "done" });
  });
}

// ── Text messages ─────────────────────────────────────────────────────
/** A number with its country code, or null. Only countries you've opened, because texts to some cost a lot and attract fraud. */
export function phoneNumber(s: string) {
  const n = s.replace(/[\s().-]/g, "").replace(/^00/, "+");
  const open = (process.env.TWILIO_COUNTRIES || "+1").split(",").map((x) => x.trim()).filter(Boolean);
  return /^\+[1-9]\d{7,14}$/.test(n) && open.some((c) => n.startsWith(c)) ? n : null;
}

/** Sends one text through Twilio and charges its cost to the account's credits. */
export async function sendText(a: Account, to: string, text: string) {
  const cost = Number(process.env.TWILIO_PRICE);
  const n = phoneNumber(to);
  if (!setup().texts || !n || !canAutomate(a) || a.paused || (await credits(a)).leftMicros < cost * 1e6) return false;
  try {
    const sid = process.env.TWILIO_ACCOUNT_SID!;
    const res = await fetch(`${process.env.TWILIO_API_URL || "https://api.twilio.com"}/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64")}` },
      body: new URLSearchParams({ To: n, From: process.env.TWILIO_FROM!, Body: text }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Twilio answered ${res.status}`);
    await recordFlat(a.id, null, "text message", "twilio", cost);
    await must(db().from("outbox").insert({ account_id: a.id, kind: "text", recipient: n }).select("id"));
    return true;
  } catch (e) {
    await logError("text message", e, a.id);
    return false;
  }
}
