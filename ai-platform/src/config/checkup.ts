import { calendarDay } from "../lib/platform/format";
import { cash } from "./money";

/** Numbers a finding can be measured by. Each comes from business_numbers() in the database. */
export const metrics = {
  sales_30_days: { label: "Money in, last 30 days", money: true, better: "up" },
  costs_30_days: { label: "Money out, last 30 days", money: true, better: "down" },
  overdue_money: { label: "Overdue money", money: true, better: "down" },
  overdue_invoices: { label: "Overdue invoices", money: false, better: "down" },
  quiet_quotes: { label: "Quotes with no answer for a week", money: false, better: "down" },
  waiting_leads: { label: "Leads waiting to hear from you", money: false, better: "down" },
  quiet_customers: { label: "Customers with nothing new for six months", money: false, better: "down" },
  late_tasks: { label: "Late tasks", money: false, better: "down" },
} as const;
export type Metric = keyof typeof metrics;
export type Numbers = Record<Metric | "sales_30_days_before" | "costs_30_days_before", number> & { oldest_overdue: string | null };

export const importances = { high: "Do first", medium: "Worth doing", low: "When there's time" } as const;
export const bases = { verified: "Seen in your records or a named source", estimate: "An estimate", missing: "Needs more information" } as const;

export const profileFields = [
  ["industry", "What kind of business is it?"],
  ["size", "How many people work in it?"],
  ["sells", "What do you sell?"],
  ["challenge", "What's the hardest part right now?"],
  ["competitors", "Who do you compete with?"],
  ["software", "What software do you use today?"],
] as const;
export type Profile = Partial<Record<(typeof profileFields)[number][0], string>>;

export const ASSESSMENT = "Do my business assessment. Look at my records, my connected apps and the web, then save it as a document and put what you find on my Check-up page.";
export const WEEKLY = "Every week, check my business again, including my connected apps: compare it with last time, add anything new to my Check-up page, and tell me whether what we changed is working.";

/** Problems plain counting can find, with no AI and no credits. */
export function noticed(n: Numbers, currency: string) {
  const many = (x: number, one: string, more: string) => `${x} ${x === 1 ? one : more}`;
  const out: { title: string; evidence: string; matters: string; action: string; request: string }[] = [];
  if (n.overdue_invoices)
    out.push({
      title: `${many(n.overdue_invoices, "invoice is", "invoices are")} overdue`,
      evidence: `${n.overdue_money ? `${cash(n.overdue_money, currency)} is late. ` : ""}The oldest was due on ${calendarDay(n.oldest_overdue!)}.`,
      matters: "It's money you've already earned.",
      action: "Write the reminders",
      request: "Look at my overdue invoices and write a friendly reminder for each one, ready for me to approve.",
    });
  if (n.waiting_leads)
    out.push({
      title: `${many(n.waiting_leads, "lead is", "leads are")} waiting to hear from you`,
      evidence: "The day to get back to them has passed, or their record hasn't changed for three days.",
      matters: "People who ask are often choosing between several businesses.",
      action: "Write the follow-ups",
      request: "Find the leads I haven't got back to, and write a short personal message to each one for me to approve.",
    });
  if (n.quiet_quotes)
    out.push({
      title: `${many(n.quiet_quotes, "quote has", "quotes have")} had no answer for a week`,
      evidence: "Sent at least seven days ago, and neither accepted nor cancelled.",
      matters: "You've done the work of pricing these already.",
      action: "Follow up on them",
      request: "Look at my open quotes that are more than a week old. Tell me which to chase first and write the messages for me to approve.",
    });
  if (n.sales_30_days_before > 0 && n.sales_30_days < n.sales_30_days_before * 0.8)
    out.push({
      title: "Less money came in",
      evidence: `${cash(n.sales_30_days, currency)} in the last 30 days, against ${cash(n.sales_30_days_before, currency)} in the 30 days before.`,
      matters: "It may be the season or the timing of one big job, so it's worth finding out which.",
      action: "Find out why",
      request: "Less money came in over the last 30 days than the 30 before. Find out why, separate what you know from what you guess, and tell me what to do about it.",
    });
  if (n.costs_30_days_before > 0 && n.costs_30_days > n.costs_30_days_before * 1.2 && n.sales_30_days * n.costs_30_days_before < n.costs_30_days * n.sales_30_days_before)
    out.push({
      title: "Costs are rising faster than sales",
      evidence: `${cash(n.costs_30_days, currency)} went out in the last 30 days, against ${cash(n.costs_30_days_before, currency)} in the 30 days before.`,
      matters: "If it lasts, you keep less of every sale.",
      action: "Review the costs",
      request: "My costs went up more than my sales in the last 30 days. Show me what changed and what I could cut or renegotiate.",
    });
  if (n.quiet_customers)
    out.push({
      title: `${many(n.quiet_customers, "customer has", "customers have")} gone quiet`,
      evidence: "Their last quote or invoice is more than six months old.",
      matters: "They already know you, so they may be easier to win than someone new.",
      action: "Win them back",
      request: "Find customers with no quote or invoice for six months, and prepare a win-back message for each one for me to approve.",
    });
  return out;
}
