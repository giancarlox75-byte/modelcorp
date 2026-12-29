import { after } from "next/server";
import { z } from "zod";
import { db, logActivity, must } from "@/lib/platform/db";
import { notify } from "@/lib/platform/email";
import { siteUrl } from "@/lib/platform/env";
import { saveContacts } from "@/lib/platform/business";
import { findSite, liveHeaders, siteBase } from "@/lib/platform/sites";
import { readBody } from "@/lib/platform/body";

const A_DAY = 60;

/** Someone filled in the contact form on a customer's live website. They become a lead, with a task to reply. */
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const key = decodeURIComponent((await params).slug);
  const s = await findSite(key);
  const base = s ? siteBase(key) : siteUrl();
  const say = (title: string, text: string, status = 200) =>
    new Response(
      `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><body style="font:18px/1.5 system-ui,sans-serif;max-width:32rem;margin:18vh auto;padding:0 24px;color:#0a0a0a;background:#fff"><h1 style="font-size:2rem;line-height:1.1">${title}</h1><p>${text}</p><p><a href="${base}" style="color:inherit">Back to the website</a></p></body></html>`,
      { status, headers: liveHeaders(base) },
    );
  if (!s || s.blocked) return say("This website is offline.", "Your message wasn't sent.", 404);
  const sent = await readBody(req, 50_000);
  if (!sent) return say("That message is too long.", "Please shorten it and try again.", 413);
  const form = await new Response(sent, { headers: { "Content-Type": req.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  const get = (k: string, max: number) => String(form?.get(k) ?? "").trim().slice(0, max);
  const email = z.email().max(254).safeParse(get("email", 254)).data?.toLowerCase() ?? "";
  const phone = get("phone", 60);
  if (!email && !phone) return say("How can they reach you?", "Please go back and add an email address or a phone number.", 400);
  // Other fields the page may have, such as a date or a service, are kept with the message.
  const extra = [...(form?.keys() ?? [])].filter((k) => !["name", "email", "phone", "message"].includes(k)).slice(0, 12).map((k) => `${k.slice(0, 40)}: ${get(k, 300)}`);
  const message = [get("message", 3000), ...extra].filter(Boolean).join("\n").slice(0, 4000);
  const name = get("name", 120) || email || phone;

  const { count } = await db().from("tasks").select("id", { count: "exact", head: true }).eq("account_id", s.account_id).eq("source", "website").gte("created_at", new Date(Date.now() - 864e5).toISOString());
  if ((count ?? 0) >= A_DAY) return say("Please try again tomorrow.", "This website has had too many messages today, so yours wasn't sent.", 429);

  // Someone already on the list is never changed by a stranger's form.
  const known = email ? await must(db().from("contacts").select("id").eq("account_id", s.account_id).eq("email", email).limit(1)) : [];
  const id = known[0]?.id ?? (await saveContacts(s.account_id, [{ name, email, phone, stage: "lead" }], "website")).saved[0].id;
  await must(db().from("tasks").insert({ account_id: s.account_id, contact_id: id, title: `Reply to ${name}`, notes: message, source: "website", due_on: new Date().toISOString().slice(0, 10) }).select("id"));
  await logActivity({ account_id: s.account_id, action: "New inquiry from your website", detail: name, outcome: "done" });
  after(notify(s.account_id, `New inquiry from ${name}`, `${name} wrote through your website.\n\n${[email, phone].filter(Boolean).join(", ")}\n\n${message}\n\nIt's on your Today page: ${siteUrl()}/app/today`));
  return say("Thank you.", "Your message was sent.");
}
