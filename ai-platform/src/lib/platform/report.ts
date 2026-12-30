import "server-only";
import { cash } from "@/config/money";
import { noticed } from "@/config/checkup";
import { noticedProducts } from "@/config/products";
import { compose, reportNames, reportText, type Report, type ReportFacts } from "@/config/report";
import { ownerEmail } from "./automation";
import { bookingsBetween } from "./booking";
import { report as sums, summary } from "./business";
import { numbers } from "./checkup";
import { addDays, clock, moment, today } from "./clock";
import { db, logError, must, type Account } from "./db";
import { sendEmail } from "./email";
import { setup, siteUrl } from "./env";
import { products } from "./products";

export type SavedReport = { id: string; day: string; content: Report };

/** How things stand now, and what happened since the last report would have come. */
export async function makeReport(a: Account): Promise<Report> {
  const day = today(a);
  const every = a.report_every;
  const back = every === "month" ? 30 : every === "week" ? 7 : 1;
  const since = addDays(day, -back);
  const from = new Date(Date.now() - back * 864e5).toISOString();
  const zone = a.booking_timezone;
  const span = every === "month" ? 30 : 7;
  const [facts, s, now, stock, booked, money, before] = await Promise.all([
    must(db().rpc("report_facts", { account: a.id, since: from })) as Promise<ReportFacts>,
    summary(a),
    numbers(a),
    products(a),
    bookingsBetween(a, moment(day, "00:00", zone) ?? Date.now(), moment(addDays(day, 1), "00:00", zone) ?? Date.now() + 864e5),
    sums(a, addDays(day, -span), addDays(day, -1)),
    sums(a, addDays(day, -span * 2), addDays(day, -span - 1)),
  ]);
  return compose({
    every,
    since,
    currency: a.currency,
    facts,
    noticed: [...noticed(now, a.currency), ...noticedProducts(stock, day, (c) => cash(c, a.currency))],
    today: [
      ...booked.map((b) => ({ text: `${clock(b.starts_at, zone)}: ${[b.title, b.name].filter(Boolean).join(", ")}`, href: "/app/bookings" })),
      ...s.tasks.filter((t) => t.due_on && t.due_on <= day).slice(0, 8).map((t) => ({ text: `${t.title}${t.due_on! < day ? " (late)" : ""}`, href: "/app/today" })),
    ],
    money: { label: `Last ${span} days`, in_cents: money.in_cents, out_cents: money.out_cents, before_in_cents: before.in_cents, before: `in the ${span} days before` },
  });
}

export const savedReports = async (account_id: string) => (await must(db().from("reports").select("id, day, content").eq("account_id", account_id).order("day", { ascending: false }).limit(30))) as SavedReport[];

/** Called by the scheduler. A quiet day is kept, but nobody is emailed to say that nothing happened. */
export async function sendReports() {
  const due = (await must(db().rpc("claim_reports", { max_rows: 25 }))) as string[];
  for (const id of due)
    try {
      const a = (await must(db().from("accounts").select("*").eq("id", id).single())) as Account;
      const r = await makeReport(a);
      await must(db().from("reports").upsert({ account_id: a.id, day: today(a), content: r }, { onConflict: "account_id,day" }).select("id"));
      await must(db().from("reports").delete().eq("account_id", a.id).lt("day", today(a, -400)).select("id"));
      const to = setup().email && !r.quiet ? await ownerEmail(a.id) : undefined;
      if (to) await sendEmail(to, `${reportNames[a.report_every]}: ${r.first?.text ?? "how things stand"}`, `${reportText(r, siteUrl())}\n\nChange when this comes, or stop it, on the same page.`);
    } catch (e) {
      await logError("report", e, id);
    }
}
