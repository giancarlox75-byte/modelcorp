import Link from "next/link";
import { Confirm, Copy, Form, Submit } from "@/components/app/Forms";
import { cash } from "@/config/money";
import { bookingLink, bookingsBetween, services, weekdays, when } from "@/lib/platform/booking";
import { addService, cancelForOwner, keepTime, removeService, saveBookingPage } from "@/lib/platform/booking-actions";
import { local, placeName } from "@/lib/platform/clock";
import { requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { toSlug } from "@/lib/platform/sites";

export const metadata = { title: "Bookings" };

const short = (t: string) => t.replace(/^0/, "");

export default async function Bookings() {
  const { account, role } = await requireAccount();
  // Until it's saved for the first time, use the time zone the customer works in.
  const zone = account.booking_slug ? account.booking_timezone : account.timezone;
  const [list, offered] = await Promise.all([bookingsBetween(account, Date.now(), Date.now() + 370 * 864e5), services(account.id)]);
  const live = account.booking_on && account.booking_slug && !account.booking_blocked;
  return (
    <div className="app-page">
      <h1>Bookings</h1>
      <p className="lead">Let people pick a time by themselves. Each new person becomes a lead, and a time can only be booked once.</p>
      {account.booking_blocked && <p className="notice">Your booking page was taken down because it breaks our terms.</p>}
      {live && (
        <div className="btns">
          <a href={bookingLink(account.booking_slug!)} target="_blank" rel="noopener" className="btn btn-solid btn-sm">
            Open your page
          </a>
          <Copy text={bookingLink(account.booking_slug!)}>Copy the link</Copy>
        </div>
      )}

      <h2>Coming up</h2>
      {list.length ? (
        <ul className="plain tasks">
          {list.map((b) => (
            <li key={b.id}>
              <span>
                <b>{[b.title, b.name].filter(Boolean).join(", ")}</b>
                <span className="task-notes">{[when(b, zone), [b.email, b.phone].filter(Boolean).join(", "), b.note].filter(Boolean).join("\n")}</span>
              </span>
              <span>
                {b.contact_id && (
                  <Link href={`/app/customers/${b.contact_id}`} className="textlink">
                    Customer
                  </Link>
                )}
              </span>
              <Confirm action={cancelForOwner} fields={{ id: b.id }} sure={b.status === "busy" ? "Make this time free again?" : setup().email ? "Cancel it and email them?" : "Cancel it? Tell them yourself, because emails aren't switched on."}>
                {b.status === "busy" ? "Remove" : "Cancel"}
              </Confirm>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Nothing booked.</p>
      )}

      <h2>Keep time free</h2>
      <p className="empty">For a job, a meeting or a day off. ModelCorp doesn&rsquo;t read your other calendars here, so add what matters.</p>
      <Form action={keepTime} className="inline">
        <div className="field">
          <label htmlFor="title">What for</label>
          <input id="title" name="title" required maxLength={120} />
        </div>
        <div className="field field-short">
          <label htmlFor="day">Day</label>
          <input id="day" name="day" type="date" required defaultValue={local(Date.now(), zone).day} />
        </div>
        <div className="field field-short">
          <label htmlFor="time">From</label>
          <input id="time" name="time" type="time" required defaultValue="09:00" />
        </div>
        <div className="field field-short">
          <label htmlFor="hours">Hours</label>
          <input id="hours" name="hours" inputMode="decimal" required defaultValue="1" />
        </div>
        <Submit>Keep free</Submit>
      </Form>

      <h2>What people can book</h2>
      {offered.length > 0 && (
        <ul className="plain">
          {offered.map((s) => (
            <li key={s.id}>
              <span>
                <b>{s.name}</b>
                <br />
                {s.minutes} minutes{s.price_cents !== null && `, ${s.price_cents ? cash(s.price_cents, account.currency) : "free"}`}
              </span>
              <Confirm action={removeService} fields={{ id: s.id }} sure="Stop offering this? Bookings already made stay.">
                Remove
              </Confirm>
            </li>
          ))}
        </ul>
      )}
      <Form action={addService} className="inline">
        <div className="field">
          <label htmlFor="name">Service</label>
          <input id="name" name="name" required maxLength={80} />
        </div>
        <div className="field field-short">
          <label htmlFor="minutes">Minutes</label>
          <input id="minutes" name="minutes" inputMode="numeric" required defaultValue="60" />
        </div>
        <div className="field field-short">
          <label htmlFor="price">Price in {account.currency}, if any</label>
          <input id="price" name="price" inputMode="decimal" />
        </div>
        <div className="field">
          <label htmlFor="about">A line about it</label>
          <input id="about" name="about" maxLength={300} />
        </div>
        <Submit>Add</Submit>
      </Form>

      {role === "owner" && (
        <>
          <h2>Your booking page</h2>
          <Form action={saveBookingPage} className="stack wide">
            <label className="tick">
              <input type="checkbox" name="on" defaultChecked={account.booking_on} />
              People can book online
            </label>
            <div className="field">
              <label htmlFor="slug">Address, after {bookingLink("")}</label>
              <input id="slug" name="slug" required minLength={3} maxLength={48} defaultValue={account.booking_slug ?? toSlug(account.name)} />
            </div>
            <div className="field">
              <label htmlFor="intro">Shown at the top: where you are, what to bring, how to prepare</label>
              <textarea id="intro" name="intro" rows={3} maxLength={600} defaultValue={account.booking_intro} />
            </div>
            <fieldset className="hours">
              <legend>When people can book. Write 9:00-17:00, or 9:00-12:00, 13:00-17:00 with a break. Leave a closed day empty.</legend>
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <div className="field" key={d}>
                  <label htmlFor={`day${d}`}>{weekdays[d]}</label>
                  <input id={`day${d}`} name={`day${d}`} maxLength={100} defaultValue={(account.booking_hours[d] ?? []).map(([a, b]) => `${short(a)}-${short(b)}`).join(", ")} />
                </div>
              ))}
            </fieldset>
            <div className="pair">
              <div className="field">
                <label htmlFor="timezone">Time zone</label>
                <select id="timezone" name="timezone" defaultValue={zone}>
                  {[...new Set(["UTC", zone, ...Intl.supportedValuesOf("timeZone")])].map((z) => (
                    <option key={z} value={z}>
                      {z.includes("/") ? `${z.split("/")[0]}, ${placeName(z)}` : z}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="notice">Hours of notice you need</label>
                <input id="notice" name="notice" inputMode="numeric" defaultValue={account.booking_notice_hours} />
              </div>
              <div className="field">
                <label htmlFor="days">Days ahead people can book, up to 90</label>
                <input id="days" name="days" inputMode="numeric" defaultValue={account.booking_days} />
              </div>
            </div>
            <Submit kind="solid">Save</Submit>
          </Form>
          <p className="empty">{setup().email ? "People get an email when they book, and a reminder the day before." : "Emails from ModelCorp aren't switched on yet, so people won't get a confirmation or a reminder."}</p>
        </>
      )}
    </div>
  );
}
