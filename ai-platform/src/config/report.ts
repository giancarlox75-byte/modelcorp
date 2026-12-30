import { cash } from "./money";

/** The regular report. Put together from the customer's own records by plain counting, so it uses no credits. */
export const reportEvery = { off: "Off", day: "Every morning", week: "Every Monday", month: "On the first of the month" } as const;
export type ReportEvery = keyof typeof reportEvery;
export const reportNames: Record<ReportEvery, string> = { off: "Business report", day: "Morning report", week: "Weekly report", month: "Monthly report" };
export const reportHours = [5, 6, 7, 8, 9, 10, 12, 15, 18];

export type ReportLine = { text: string; href?: string };
export type ReportSection = { name: string; from: string; lines: ReportLine[] };
export type Report = { every: ReportEvery; since: string; first: (ReportLine & { why: string }) | null; sections: ReportSection[]; quiet: boolean };

export type ReportFacts = {
  leads: number; bookings: number; paid: number; paid_cents: number; accepted: number; talks: number; needs_person: number; failed: number;
};
type Input = {
  every: ReportEvery;
  since: string;
  currency: string;
  facts: ReportFacts;
  /** Problems from the Check-up page, most urgent first. */
  noticed: { title: string; evidence: string; request: string }[];
  today: { text: string; href: string }[];
  money: { label: string; in_cents: number; out_cents: number; before_in_cents: number | null; before: string };
};

const n = (x: number, one: string, more: string) => `${x.toLocaleString("en-US")} ${x === 1 ? one : more}`;

export function compose({ every, since, currency, facts: f, noticed, today, money }: Input): Report {
  const ask = (s: string) => `/app?ask=${encodeURIComponent(s)}`;
  const news: ReportLine[] = [
    f.leads && { text: n(f.leads, "new lead", "new leads"), href: "/app/customers" },
    f.bookings && { text: n(f.bookings, "new booking", "new bookings"), href: "/app/bookings" },
    f.accepted && { text: n(f.accepted, "quote accepted", "quotes accepted"), href: "/app/money" },
    f.paid && { text: `${n(f.paid, "invoice paid", "invoices paid")}${f.paid_cents ? `, ${cash(f.paid_cents, currency)}` : ""}`, href: "/app/money" },
    f.talks && { text: `${n(f.talks, "visitor", "visitors")} talked with your website assistant${f.needs_person ? `. ${n(f.needs_person, "wants", "want")} to hear from you` : ""}`, href: "/app/assistant" },
    f.failed && { text: `${n(f.failed, "action", "actions")} didn't go through`, href: "/app/activity" },
  ].filter((x) => Boolean(x)) as ReportLine[];
  const moved = money.before_in_cents === null || !money.before_in_cents ? "" : `, against ${cash(money.before_in_cents, currency)} ${money.before}`;
  const sums: ReportLine[] = money.in_cents || money.out_cents || money.before_in_cents ? [{ text: `${money.label}: ${cash(money.in_cents, currency)} in${moved}`, href: "/app/money" }, { text: `${cash(money.out_cents, currency)} out`, href: "/app/money" }] : [];
  const sections: ReportSection[] = [
    { name: "New since the last report", from: "your customers, bookings, invoices and website assistant", lines: news },
    { name: "Today", from: "your bookings and tasks", lines: today },
    { name: "Money", from: "the money you record here", lines: sums },
    { name: "Needs attention", from: "your Check-up page", lines: noticed.slice(1).map((x) => ({ text: `${x.title}. ${x.evidence}`, href: ask(x.request) })) },
  ];
  return {
    every,
    since,
    first: noticed[0] ? { text: noticed[0].title, why: noticed[0].evidence, href: ask(noticed[0].request) } : today[0] ? { ...today[0], why: "It's the first thing on today." } : null,
    sections: sections.filter((s) => s.lines.length),
    quiet: !news.length && !today.length && !noticed.length,
  };
}

/** The same report as an email. */
export const reportText = (r: Report, site: string) =>
  [r.first && `Do this first: ${r.first.text}\n${r.first.why}`, ...r.sections.map((s) => `${s.name}\n${s.lines.map((l) => `- ${l.text}`).join("\n")}\n(From ${s.from}.)`), `Open it: ${site}/app/today/report`].filter(Boolean).join("\n\n");
