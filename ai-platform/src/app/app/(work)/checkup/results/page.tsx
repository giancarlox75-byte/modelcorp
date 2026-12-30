import Link from "next/link";
import { CheckupTabs } from "@/components/app/CheckupTabs";
import { cash } from "@/config/money";
import { requireAccount } from "@/lib/platform/db";
import { results } from "@/lib/platform/results";

export const metadata = { title: "Results" };

const spans = { "30": "30 days", "90": "90 days", "365": "12 months" } as const;
const plural = (n: number, one: string, more: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : more}`;

export default async function Results({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { account } = await requireAccount();
  const asked = (await searchParams).days ?? "";
  const days = asked in spans ? (asked as keyof typeof spans) : "30";
  const r = await results(account, Number(days));
  const money = (c: number) => cash(c, account.currency);
  const leads = r.leads.website ?? 0, booking = r.leads.booking ?? 0, assistant = r.leads.assistant ?? 0;
  const done: [string, string][] = [
    [plural(r.sent.reminder ?? 0, "reminder", "reminders"), "sent about late invoices"],
    [plural(r.bookings, "booking", "bookings"), "made online"],
    [plural(assistant, "person", "people"), "met by your website assistant"],
    [plural(leads, "person", "people"), "who wrote through your website"],
    [plural(booking, "new person", "new people"), "from your booking page"],
    [plural(r.sent.review ?? 0, "customer", "customers"), "asked for a review"],
    [plural(r.fixed, "finding", "findings"), "marked fixed"],
  ];
  return (
    <div className="app-page">
      <h1>Check-up</h1>
      <p className="lead">What came of it, counted from your own records.</p>
      <CheckupTabs />
      <nav className="spans" aria-label="How far back">
        {Object.entries(spans).map(([d, name]) => (
          <Link key={d} href={`/app/checkup/results?days=${d}`} aria-current={d === days ? "true" : undefined}>
            {name}
          </Link>
        ))}
      </nav>

      <h2>Money that came in</h2>
      <dl className="stats">
        <div>
          <dt>Paid after a reminder</dt>
          <dd>{money(r.chased_cents)}</dd>
          <dd>{plural(r.chased, "late invoice", "late invoices")} paid within 30 days of a reminder ModelCorp sent</dd>
        </div>
        <div>
          <dt>From your site, bookings and assistant</dt>
          <dd>{money(r.found_cents)}</dd>
          <dd>{plural(r.found, "invoice", "invoices")} paid by customers who first came through your website, booking page or assistant</dd>
        </div>
      </dl>
      <p className="empty">These are real payments. Some might have come anyway, and one invoice can be in both, so don&rsquo;t add them together.</p>

      <h2>Still possible</h2>
      <dl className="stats">
        <div>
          <dt>Overdue now</dt>
          <dd>{money(r.late_cents)}</dd>
          <dd>Earned, but not paid yet</dd>
        </div>
        <div>
          <dt>Quotes without an answer</dt>
          <dd>{money(r.quoted_cents)}</dd>
          <dd>Not all quotes are accepted</dd>
        </div>
      </dl>

      <h2>Work done for you</h2>
      {done.some(([n]) => !n.startsWith("0 ")) ? (
        <ul className="plain">
          {done.filter(([n]) => !n.startsWith("0 ")).map(([n, what]) => (
            <li key={what}>
              <span>
                <b>{n}</b> {what}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          Nothing yet. Turn on <Link href="/app/settings#followups" className="textlink">automatic follow-ups</Link>, your <Link href="/app/bookings" className="textlink">booking page</Link> or your <Link href="/app/assistant" className="textlink">website assistant</Link>, and what they bring is counted here.
        </p>
      )}
    </div>
  );
}
