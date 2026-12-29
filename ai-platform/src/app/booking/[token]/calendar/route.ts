import { z } from "zod";
import { ownLink } from "@/lib/platform/booking";
import { db, must } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";

const stamp = (d: string) => new Date(d).toISOString().replace(/[-:]|\.\d+/g, "");
const escape = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\s+/g, " ");

/** The booking as a calendar file, which every phone understands. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const b = setup().data && z.uuid().safeParse(token).success ? await must(db().from("bookings").select("id, token, title, starts_at, ends_at, created_at, accounts(name)").eq("token", token).eq("status", "booked").maybeSingle()) : null;
  if (!b) return new Response(null, { status: 404 });
  const { name } = b.accounts as unknown as { name: string };
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ModelCorp//Booking//EN", "BEGIN:VEVENT", `UID:${b.id}@modelcorp`, `DTSTAMP:${stamp(b.created_at)}`, `DTSTART:${stamp(b.starts_at)}`, `DTEND:${stamp(b.ends_at)}`, `SUMMARY:${escape(`${b.title}, ${name}`)}`, `DESCRIPTION:${ownLink(b)}`, "END:VEVENT", "END:VCALENDAR"];
  return new Response(lines.join("\r\n") + "\r\n", { headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'attachment; filename="booking.ics"', "Cache-Control": "no-store" } });
}
