import "server-only";
import { z } from "zod";
import { getPlan } from "@/config/plans";
import { saveContacts } from "./business";
import { addDays, clock, local, longDay, moment, placeName, type Hours } from "./clock";
import { sendText } from "./automation";
import { db, logActivity, must, type Account } from "./db";
import { notify, plain, sendEmail } from "./email";
import { siteUrl } from "./env";

/** Online booking: which times are free, and taking one. */
export type Service = { id: string; name: string; about: string; minutes: number; price_cents: number | null };
export type Booking = { id: string; account_id: string; service_id: string | null; contact_id: string | null; status: "booked" | "busy" | "cancelled"; title: string; name: string; email: string; phone: string; note: string; starts_at: string; ends_at: string; token: string };

export const bookingLink = (slug: string) => `${siteUrl()}/book/${slug}`;
export const ownLink = (b: Pick<Booking, "token">) => `${siteUrl()}/booking/${b.token}`;
export const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const when = (b: Pick<Booking, "starts_at" | "ends_at">, zone: string) => `${longDay(b.starts_at, zone)}, ${clock(b.starts_at, zone)} to ${clock(b.ends_at, zone)}`;
export const services = async (account_id: string) => (await must(db().from("services").select("id, name, about, minutes, price_cents").eq("account_id", account_id).order("created_at"))) as Service[];

/** Reads "9:00-12:30, 13:30-17:00". An empty text means closed. */
export function readHours(text: string): [string, string][] {
  const out = text.split(",").map((s) => s.trim()).filter(Boolean).map((s) => {
    const m = /^(\d{1,2})(?::(\d\d))?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d\d))?$/.exec(s);
    const t = (h: string, min = "00") => (Number(h) < 24 && Number(min) < 60 ? `${h.padStart(2, "0")}:${min}` : "");
    const from = m && t(m[1], m[2]);
    const to = m && t(m[3], m[4]);
    if (!from || !to || from >= to) throw new Error(`Write opening hours like 9:00-17:00. This couldn't be read: ${s.slice(0, 40)}`);
    return [from, to] as [string, string];
  });
  out.sort();
  if (out.length > 4 || out.some((r, i) => i > 0 && r[0] < out[i - 1][1])) throw new Error("Opening hours on one day can't overlap.");
  return out;
}

/** The seven boxes of HoursFields. */
export const hoursFrom = (f: FormData): Hours => Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, readHours(String(f.get(`day${d}`) ?? "").slice(0, 100))]));

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const time = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Every free start, by day, or just the first of each day. A visitor's choice is always checked against this again on the server. */
export async function freeTimes(a: Account, minutes: number, only?: string, firstOnly = false) {
  const zone = a.booking_timezone;
  const now = Date.now();
  const first = local(now, zone).day;
  const days = Array.from({ length: a.booking_days + 1 }, (_, n) => addDays(first, n)).filter((d) => !only || d === only);
  if (!days.length) return [];
  const taken = (await must(
    db().from("bookings").select("starts_at, ends_at").eq("account_id", a.id).neq("status", "cancelled")
      .gt("ends_at", new Date(Date.parse(days[0]) - 2 * 864e5).toISOString()).lt("starts_at", new Date(Date.parse(days.at(-1)!) + 3 * 864e5).toISOString()).limit(5000),
  )).map((b) => [Date.parse(b.starts_at), Date.parse(b.ends_at)]);
  const step = Math.min(minutes, 30);
  return days
    .map((day) => {
      const times: number[] = [];
      for (const [from, to] of (a.booking_hours as Hours)[new Date(`${day}T00:00:00Z`).getUTCDay()] ?? [])
        for (let m = mins(from); m + minutes <= mins(to) && !(firstOnly && times.length); m += step) {
          const at = moment(day, time(m), zone);
          if (at === null || at < now + a.booking_notice_hours * 36e5) continue;
          if (!taken.some(([s, e]) => s < at + minutes * 6e4 && e > at)) times.push(at);
        }
      return { day, times };
    })
    .filter((d) => d.times.length);
}

export const findBookingPage = async (slug: string) => (await must(db().from("accounts").select("*").eq("booking_slug", slug).eq("booking_on", true).eq("booking_blocked", false).maybeSingle())) as Account | null;

export const visitor = z.object({ name: z.string().trim().min(1).max(120), email: z.email().max(254).transform((e) => e.toLowerCase()), phone: z.string().trim().max(60), note: z.string().trim().max(1000), text_ok: z.boolean() });

/** A stranger books a time on the public page. */
export async function bookOnline(a: Account, service_id: string, at: number, who: z.infer<typeof visitor>) {
  const s = (await services(a.id)).find((x) => x.id === service_id);
  if (!s) throw new Error("That service isn't offered any more. Start again.");
  const day = local(at, a.booking_timezone).day;
  if (!(await freeTimes(a, s.minutes, day))[0]?.times.includes(at)) throw new Error("Someone has just taken that time. Choose another.");
  const [recent, theirs] = await Promise.all([
    db().from("bookings").select("id", { count: "exact", head: true }).eq("account_id", a.id).neq("email", "").gte("created_at", new Date(Date.now() - 864e5).toISOString()),
    db().from("bookings").select("id", { count: "exact", head: true }).eq("account_id", a.id).eq("email", who.email).eq("status", "booked").gte("starts_at", new Date().toISOString()),
  ]);
  if (recent.error || theirs.error) throw new Error("Booking isn't working just now. Try again in a minute.");
  if ((theirs.count ?? 0) >= 3) throw new Error("There are already three bookings with that email address. Contact the business to make more.");
  if ((recent.count ?? 0) >= (getPlan(a.plan)!.price.monthly ? 100 : 20)) throw new Error("Online booking is very busy today. Please try again tomorrow.");

  const { text_ok, ...person } = who;
  // Someone already on the list is never changed by a stranger.
  const known = await must(db().from("contacts").select("id").eq("account_id", a.id).eq("email", who.email).limit(1));
  const [b] = (await must(db().rpc("book", { account: a.id, b: { ...person, service_id, contact_id: known[0]?.id ?? null, status: "booked", title: s.name, starts_at: new Date(at).toISOString(), ends_at: new Date(at + s.minutes * 6e4).toISOString() } }))) as Booking[];
  if (!b) throw new Error("Someone has just taken that time. Choose another.");
  if (text_ok && who.phone) await must(db().from("bookings").update({ text_ok }).eq("id", b.id).select("id"));
  if (!known[0]) {
    const { saved } = await saveContacts(a.id, [{ name: who.name, email: who.email, phone: who.phone, stage: "lead" }], "booking");
    await must(db().from("bookings").update({ contact_id: saved[0].id }).eq("id", b.id).select("id"));
  }
  await logActivity({ account_id: a.id, action: "New booking", detail: `${who.name}, ${s.name}, ${when(b, a.booking_timezone)}`, outcome: "done" });
  return b;
}

/** The emails that follow a booking. */
export async function tellBooked(a: Account, b: Booking) {
  const at = `${when(b, a.booking_timezone)} (${placeName(a.booking_timezone)} time)`;
  await Promise.all([
    notify(a.id, `New booking: ${b.name}`, `${b.title}\n${at}\n\n${[b.name, b.email, b.phone].filter(Boolean).join(", ")}\n${b.note}\n\n${siteUrl()}/app/bookings`),
    sendEmail(b.email, `Your booking with ${plain(a.name)}`, `${plain(b.title)} with ${plain(a.name)}\n${at}\n\nSee or cancel it: ${ownLink(b)}\n\nDidn't book this? Someone may have typed your address by mistake. Use the link to cancel it.`),
  ]);
}

/** Cancels a booking, for the visitor (by its private link) or for the owner. */
export async function cancelBooking(by: { token: string } | { account_id: string; id: string }) {
  let q = db().from("bookings").update({ status: "cancelled" }).neq("status", "cancelled").gt("starts_at", new Date().toISOString());
  q = "token" in by ? q.eq("token", by.token).eq("status", "booked") : q.eq("account_id", by.account_id).eq("id", by.id);
  const [b] = (await must(q.select("*"))) as Booking[];
  if (!b) return null;
  const a = (await must(db().from("accounts").select("*").eq("id", b.account_id).single())) as Account;
  const at = `${when(b, a.booking_timezone)} (${placeName(a.booking_timezone)} time)`;
  if ("token" in by) {
    await logActivity({ account_id: a.id, action: "A booking was cancelled", detail: `${b.name}, ${b.title}, ${at}`, outcome: "done" });
    await notify(a.id, `Cancelled: ${b.name}`, `${b.name} cancelled ${b.title}.\n${at}\n\nThe time is free again.`);
  } else if (b.email) await sendEmail(b.email, `${plain(a.name)} cancelled your booking`, `${plain(b.title)}\n${at}\n\nThis booking was cancelled by ${plain(a.name)}. Contact them directly to arrange another time.`);
  return b;
}

/** Called by the scheduler: one reminder the day before. */
export async function sendReminders() {
  const now = Date.now();
  const due = await must(db().from("bookings").select("id").eq("status", "booked").eq("reminded", false).neq("email", "").gt("starts_at", new Date(now + 36e5).toISOString()).lt("starts_at", new Date(now + 864e5).toISOString()).lt("created_at", new Date(now - 3 * 36e5).toISOString()).limit(50));
  if (!due.length) return 0;
  // Claiming them first means two schedulers can't both send.
  const mine = (await must(db().from("bookings").update({ reminded: true }).in("id", due.map((b) => b.id)).eq("reminded", false).select("*, accounts(*)"))) as (Booking & { text_ok: boolean; accounts: Account })[];
  await Promise.all(mine.map((b) => sendEmail(b.email, `Reminder: ${plain(b.title)} with ${plain(b.accounts.name)}`, `${when(b, b.accounts.booking_timezone)} (${placeName(b.accounts.booking_timezone)} time)\n\nSee or cancel it: ${ownLink(b)}`)));
  for (const b of mine)
    if (b.text_ok && b.accounts.text_reminders) await sendText(b.accounts, b.phone, `Reminder from ${plain(b.accounts.name)}: ${plain(b.title)}, ${when(b, b.accounts.booking_timezone)}. Change or cancel: ${ownLink(b)} Reply STOP to get no more texts.`);
  return mine.length;
}

/** Keeps time free for something else. */
export async function addBusy(a: Account, d: { title: string; day: string; time: string; minutes: number; contact_id?: string | null }) {
  const at = moment(d.day, d.time, a.booking_timezone);
  if (at === null) throw new Error("The clocks change then, so that time doesn't exist. Choose another.");
  if (d.contact_id && !(await must(db().from("contacts").select("id").eq("account_id", a.id).eq("id", d.contact_id))).length) throw new Error("There's no customer with that id.");
  const [b] = (await must(db().rpc("book", { account: a.id, b: { status: "busy", title: d.title, contact_id: d.contact_id ?? null, starts_at: new Date(at).toISOString(), ends_at: new Date(at + d.minutes * 6e4).toISOString() } }))) as Booking[];
  if (!b) throw new Error("There's already something at that time.");
  return b;
}

export const bookingsBetween = async (a: Account, from: number, to: number) => (await must(db().from("bookings").select("*").eq("account_id", a.id).neq("status", "cancelled").gt("ends_at", new Date(from).toISOString()).lt("starts_at", new Date(to).toISOString()).order("starts_at").limit(300))) as Booking[];
