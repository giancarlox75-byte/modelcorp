"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { cash, toCents } from "@/config/money";
import type { Result } from "./actions";
import { canAutomate, phoneNumber } from "./automation";
import { addBusy, bookOnline, cancelBooking, findBookingPage, readHours, services, tellBooked, visitor } from "./booking";
import { realZone } from "./clock";
import { db, lockedOut, logActivity, must, requireAccount } from "./db";
import { setup } from "./env";
import { toSlug } from "./sites";

async function member() {
  const s = await requireAccount();
  if (lockedOut(s)) redirect("/app");
  return s;
}
const text = (f: FormData, name: string, max = 300) => String(f.get(name) ?? "").trim().slice(0, max);
const say = (e: unknown, fallback: string): Result => ({ error: e instanceof z.ZodError || !(e instanceof Error) ? fallback : e.message });

// ── The owner ─────────────────────────────────────────────────────────
export async function saveBookingPage(_: Result, f: FormData): Promise<Result> {
  const { account, role } = await member();
  if (role !== "owner") return { error: "Only the owner can change the booking page." };
  const slug = toSlug(text(f, "slug", 48));
  if (slug.length < 3) return { error: "Choose an address with at least 3 letters or numbers." };
  const on = f.get("on") === "on";
  if (on && !(await services(account.id)).length) return { error: "Add at least one service first." };
  let hours;
  try {
    hours = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, readHours(text(f, `day${d}`, 100))]));
  } catch (e) {
    return say(e, "Check the opening hours.");
  }
  const zone = text(f, "timezone", 60);
  if (!zone || !realZone(zone)) return { error: "Choose a time zone from the list." };
  const { error } = await db()
    .from("accounts")
    .update({
      booking_slug: slug,
      booking_on: on,
      booking_hours: hours,
      booking_timezone: zone,
      booking_notice_hours: z.coerce.number().int().min(0).max(720).catch(12).parse(f.get("notice")),
      booking_days: z.coerce.number().int().min(1).max(90).catch(30).parse(f.get("days")),
      booking_intro: text(f, "intro", 600),
    })
    .eq("id", account.id);
  if (error?.code === "23505") return { error: "That address is taken. Choose another." };
  if (error) throw new Error(error.message);
  if (on !== account.booking_on) await logActivity({ account_id: account.id, action: on ? "Opened online booking" : "Closed online booking", outcome: "done" });
  revalidatePath("/app", "layout");
  return { ok: on ? "Saved. People can book." : "Saved. Online booking is off." };
}

export async function addService(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const price = text(f, "price", 20).replace(/,/g, "");
  const d = z.object({ name: z.string().min(1).max(80), minutes: z.coerce.number().int().min(5).max(720), price: z.number().min(0).max(1e6).nullable() }).safeParse({ name: text(f, "name", 80), minutes: f.get("minutes"), price: price ? Number(price) : null });
  if (!d.success) return { error: "A service needs a name and a length from 5 to 720 minutes." };
  if ((await services(account.id)).length >= 30) return { error: "You can offer up to 30 services." };
  await must(db().from("services").insert({ account_id: account.id, name: d.data.name, minutes: d.data.minutes, about: text(f, "about"), price_cents: d.data.price === null ? null : toCents(d.data.price) }).select("id"));
  revalidatePath("/app/bookings");
  return { ok: `${d.data.name} was added${d.data.price ? ` at ${cash(toCents(d.data.price), account.currency)}` : ""}.` };
}

export async function removeService(f: FormData) {
  const { account } = await member();
  await must(db().from("services").delete().eq("account_id", account.id).eq("id", z.uuid().parse(f.get("id"))).select("id"));
  revalidatePath("/app/bookings");
}

export async function keepTime(_: Result, f: FormData): Promise<Result> {
  const { account } = await member();
  const d = z.object({ title: z.string().min(1).max(120), day: z.iso.date(), time: z.string().regex(/^\d\d:\d\d$/), hours: z.coerce.number().min(0.25).max(336) }).safeParse({ title: text(f, "title", 120), day: f.get("day"), time: f.get("time"), hours: f.get("hours") });
  if (!d.success) return { error: "Say what it's for, when it starts and how many hours it takes." };
  try {
    await addBusy(account, { ...d.data, minutes: Math.round(d.data.hours * 60) });
  } catch (e) {
    return say(e, "That didn't work. Try again.");
  }
  revalidatePath("/app", "layout");
  return { ok: "Kept free." };
}

export async function cancelForOwner(f: FormData) {
  const { account } = await member();
  await cancelBooking({ account_id: account.id, id: z.uuid().parse(f.get("id")) });
  revalidatePath("/app", "layout");
}

// ── The visitor. Anyone can call these. ───────────────────────────────
export async function bookTime(_: Result, f: FormData): Promise<Result> {
  if (!setup().data) return { error: "Online booking isn't open." };
  const a = await findBookingPage(text(f, "slug", 48));
  if (!a) return { error: "Online booking has closed." };
  const text_ok = f.get("text_ok") === "on" && a.text_reminders && setup().texts && canAutomate(a);
  if (text_ok && !phoneNumber(text(f, "phone", 60))) return { error: `For a text reminder, write your phone number with its country code, such as +1 555 010 0199. We can text numbers that start with ${(process.env.TWILIO_COUNTRIES || "+1").replace(/,/g, " or ")}.` };
  const who = visitor.safeParse({ text_ok, name: text(f, "name", 120), email: text(f, "email"), phone: text(f, "phone", 60), note: text(f, "note", 1000) });
  if (!who.success) return { error: "Check your name and email address." };
  let token: string;
  try {
    const b = await bookOnline(a, z.uuid().parse(f.get("service")), z.coerce.number().int().parse(f.get("at")), who.data);
    after(tellBooked(a, b));
    token = b.token;
  } catch (e) {
    return say(e, "That didn't work. Start again.");
  }
  redirect(`/booking/${token}?new=1`);
}

export async function cancelForVisitor(f: FormData) {
  const token = z.uuid().parse(f.get("token"));
  await cancelBooking({ token });
  redirect(`/booking/${token}`);
}
