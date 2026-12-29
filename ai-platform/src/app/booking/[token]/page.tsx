import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import "../../app/app.css";
import { Confirm } from "@/components/app/Forms";
import { when, type Booking } from "@/lib/platform/booking";
import { cancelForVisitor } from "@/lib/platform/booking-actions";
import { placeName } from "@/lib/platform/clock";
import { db, must, type Account } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";

export const metadata: Metadata = { title: "Your booking", robots: { index: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

/** One booking, for whoever has its private link. */
export default async function YourBooking({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ new?: string }> }) {
  const { token } = await params;
  const b = setup().data && z.uuid().safeParse(token).success ? ((await must(db().from("bookings").select("*, accounts(name, booking_slug, booking_on, booking_blocked, booking_timezone, booking_intro)").eq("token", token).neq("status", "busy").maybeSingle())) as (Booking & { accounts: Account }) | null) : null;
  if (!b) notFound();
  const a = b.accounts;
  const off = b.status === "cancelled";
  const past = Date.parse(b.starts_at) < Date.now();
  return (
    <main id="main" className="public-page">
      <h1>{off ? "This booking is cancelled." : (await searchParams).new ? "You're booked." : "Your booking"}</h1>
      <p className="lead">
        {b.title} with {a.name}
        {"\n"}
        {when(b, a.booking_timezone)}, {placeName(a.booking_timezone)} time
      </p>
      {!off && a.booking_intro && <p className="lead">{a.booking_intro}</p>}
      <div className="btns">
        {!off && !past && (
          <a href={`/booking/${token}/calendar`} className="btn btn-line btn-sm">
            Add to your calendar
          </a>
        )}
        {(off || past) && a.booking_on && !a.booking_blocked && a.booking_slug && (
          <Link href={`/book/${a.booking_slug}`} className="btn btn-solid btn-sm">
            Book another time
          </Link>
        )}
      </div>
      {!off && !past && (
        <>
          <p className="empty">Keep this page&rsquo;s link: it&rsquo;s how you change your mind.{setup().email && " We've emailed it to you too."}</p>
          <Confirm action={cancelForVisitor} fields={{ token }} sure="Cancel this booking?">
            Cancel booking
          </Confirm>
        </>
      )}
    </main>
  );
}
