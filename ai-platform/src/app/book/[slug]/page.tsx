import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import "../../app/app.css";
import { Form, Submit } from "@/components/app/Forms";
import { cash } from "@/config/money";
import { canAutomate } from "@/lib/platform/automation";
import { findBookingPage, freeTimes, services } from "@/lib/platform/booking";
import { bookTime } from "@/lib/platform/booking-actions";
import { clock, local, longDay, placeName } from "@/lib/platform/clock";
import { setup } from "@/lib/platform/env";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ service?: string; day?: string; at?: string }> };
export const dynamic = "force-dynamic";

const find = async (slug: string) => (setup().data && /^[a-z0-9-]{3,48}$/.test(slug) ? findBookingPage(slug) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const a = await find((await params).slug);
  return a ? { title: { absolute: `Book a time with ${a.name}` }, description: `Choose a time with ${a.name}.` } : { title: "Book a time" };
}

/** Where our customers' customers choose a time. Every step is a plain link, so it works on any phone. */
export default async function Book({ params, searchParams }: Props) {
  const { slug } = await params;
  const a = await find(slug);
  if (!a) notFound();
  const q = await searchParams;
  const zone = a.booking_timezone;
  const offered = await services(a.id);
  const service = offered.find((s) => s.id === q.service) ?? (offered.length === 1 ? offered[0] : undefined);
  const day = service && /^\d{4}-\d\d-\d\d$/.test(q.day ?? "") ? (await freeTimes(a, service.minutes, q.day))[0] : undefined;
  const days = service && !day ? await freeTimes(a, service.minutes, undefined, true) : [];
  const at = day?.times.find((t) => String(t) === q.at);
  const to = (p: Record<string, string>) => `/book/${slug}?${new URLSearchParams({ service: service?.id ?? "", ...p })}`;
  const noon = (d: string) => `${d}T12:00:00Z`;
  return (
    <main id="main" className="public-page">
      <h1>{a.name}</h1>
      {a.booking_intro && <p className="lead">{a.booking_intro}</p>}
      {!offered.length && <p className="empty">There&rsquo;s nothing to book right now.</p>}

      {service ? (
        <>
          <h2>{service.name}</h2>
          <p>
            {service.minutes} minutes{service.price_cents !== null && `, ${service.price_cents ? cash(service.price_cents, a.currency) : "free"}`}
            {service.about && <><br />{service.about}</>}
          </p>
          {offered.length > 1 && (
            <Link href={`/book/${slug}`} className="textlink">
              Choose something else
            </Link>
          )}
        </>
      ) : (
        offered.length > 0 && (
          <>
            <h2>What would you like to book?</h2>
            <ul className="list">
              {offered.map((s) => (
                <li key={s.id}>
                  <Link href={`/book/${slug}?service=${s.id}`}>
                    <b>{s.name}</b>
                    <span>
                      {s.minutes} minutes{s.price_cents !== null && `, ${s.price_cents ? cash(s.price_cents, a.currency) : "free"}`}
                      {s.about && `. ${s.about}`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )
      )}

      {service && !day && (
        <>
          <h2>Choose a day</h2>
          {days.length ? (
            <nav aria-label="Days" className="slots">
              {days.map((d) => (
                <Link key={d.day} href={to({ day: d.day })} className="btn btn-line btn-sm">
                  {new Date(noon(d.day)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" })}
                </Link>
              ))}
            </nav>
          ) : (
            <p className="empty">Every time is taken for now. Please look again later.</p>
          )}
        </>
      )}
      {service && day && !at && (
        <>
          <h2>{longDay(noon(day.day), "UTC")}</h2>
          <p className="empty">Times are in {placeName(zone)} time.{" "}
            <Link href={to({})} className="textlink">
              Choose another day
            </Link>
          </p>
          <nav aria-label="Times" className="slots">
            {day.times.map((t) => (
              <Link key={t} href={to({ day: day.day, at: String(t) })} className="btn btn-line btn-sm">
                {clock(t, zone)}
              </Link>
            ))}
          </nav>
        </>
      )}
      {service && day && at && (
        <>
          <h2>
            {longDay(at, zone)}, {clock(at, zone)}
          </h2>
          <p className="empty">
            {placeName(zone)} time, now {clock(Date.now(), zone)} there.{" "}
            <Link href={to({ day: local(at, zone).day })} className="textlink">
              Change
            </Link>
          </p>
          <Form action={bookTime} className="stack">
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="service" value={service.id} />
            <input type="hidden" name="at" value={at} />
            <div className="field">
              <label htmlFor="name">Your name</label>
              <input id="name" name="name" required maxLength={120} autoComplete="name" />
            </div>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" required maxLength={254} autoComplete="email" />
            </div>
            <div className="field">
              <label htmlFor="phone">Phone, if you like</label>
              <input id="phone" name="phone" type="tel" maxLength={60} autoComplete="tel" />
            </div>
            {a.text_reminders && setup().texts && canAutomate(a) && (
              <label className="tick">
                <input type="checkbox" name="text_ok" />
                <span>Text me a reminder the day before. One text for this booking. Message and data rates may apply. Reply STOP to end them.</span>
              </label>
            )}
            <div className="field">
              <label htmlFor="note">Anything they should know</label>
              <textarea id="note" name="note" rows={3} maxLength={1000} />
            </div>
            <Submit kind="solid" wait="Booking">
              Book it
            </Submit>
          </Form>
        </>
      )}
      <footer>
        Your details go to {a.name}, which uses ModelCorp for its bookings.{" "}
        <Link href="/privacy" className="textlink">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
