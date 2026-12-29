import "server-only";
import { db, logError, must } from "./db";
import { setup } from "./env";

/** Sends one plain email from ModelCorp itself, through Resend. Does nothing if that isn't set up. */
export async function sendEmail(to: string, subject: string, text: string, { reply, stop }: { reply?: string; stop?: string } = {}) {
  if (!setup().email) return false;
  try {
    const res = await fetch(`${process.env.RESEND_API_URL || "https://api.resend.com"}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: subject.replace(/\s+/g, " ").slice(0, 200), text, ...(reply && { reply_to: reply }), ...(stop && { headers: { "List-Unsubscribe": `<${stop}>` } }) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error(`Resend answered ${res.status}`);
    return true;
  } catch (e) {
    await logError("email", e);
    return false;
  }
}

/** Tells the workspace's owner about something that happened while they were away. */
export async function notify(account_id: string, subject: string, text: string) {
  if (!setup().email) return;
  const rows = await must(db().from("members").select("email, accounts(email_updates)").eq("account_id", account_id).eq("role", "owner").limit(1));
  const row = rows[0] as unknown as { email: string; accounts: { email_updates: boolean } } | undefined;
  if (row?.accounts.email_updates) await sendEmail(row.email, subject, `${text}\n\nYou can turn these emails off in ModelCorp, under Settings.`);
}

/** Names go into emails to people who may never have heard of the sender, so they can't carry links. */
export const plain = (s: string) => s.replace(/https?:\/\/\S*|\S*[^\s.]{2}\.[a-z]{2,}\S*/gi, "").replace(/\s+/g, " ").trim().slice(0, 80) || "a business";
