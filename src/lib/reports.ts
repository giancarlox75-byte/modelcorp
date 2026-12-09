import type { SupabaseClient } from "@supabase/supabase-js";
import { normalizeProfitability } from "@/lib/finance/types";
import { STATUS_LABEL } from "@/lib/projects/types";
import { LEAD_STATUS_LABEL } from "@/lib/leads/status";
import { categoryLabel } from "@/lib/modernization";

/**
 * Business reports, built from the live tables (finance roles only, through RLS).
 * Each report is a plain table so the page and the CSV export share one source.
 * Nothing here is estimated or filled in: an empty table means no records yet.
 */

export type ColType = "text" | "money" | "int" | "pct" | "date" | "days" | "rating";
export interface Report {
  key: ReportKey;
  title: string;
  about: string;
  columns: { l: string; t: ColType }[];
  rows: (string | number | null)[][];
  /** Optional totals row (same shape as rows). */
  total?: (string | number | null)[];
}

export const REPORTS = [
  { key: "revenue_month", l: "Revenue by month" },
  { key: "revenue_project", l: "Revenue by project" },
  { key: "expenses_project", l: "Expenses by project" },
  { key: "profit", l: "Gross profit" },
  { key: "profit_service", l: "Profit by service" },
  { key: "contractors", l: "Contractor performance" },
  { key: "completion", l: "Completion times" },
  { key: "delayed", l: "Delayed projects" },
  { key: "leads", l: "Lead conversion" },
  { key: "satisfaction", l: "Customer satisfaction" },
] as const;
export type ReportKey = (typeof REPORTS)[number]["key"];

const month = (d: string) => d.slice(0, 7);
const monthLabel = (m: string) => new Date(m + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const daysBetween = (a: string, b: string) => Math.round((new Date(b.slice(0, 10) + "T12:00:00Z").getTime() - new Date(a.slice(0, 10) + "T12:00:00Z").getTime()) / 864e5);
const inRange = (d: string | null | undefined, from: string, to: string) => !!d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

/** Months from `from` through `to`, inclusive (YYYY-MM). */
function monthsBetween(from: string, to: string) {
  const out: string[] = [];
  let y = +from.slice(0, 4);
  let m = +from.slice(5, 7);
  const end = to.slice(0, 7);
  for (let i = 0; i < 60; i++) {
    const k = `${y}-${String(m).padStart(2, "0")}`;
    if (k > end) break;
    out.push(k);
    m++;
    if (m > 12) (m = 1), y++;
  }
  return out;
}

export async function loadReport(supabase: SupabaseClient, key: ReportKey, from: string, to: string): Promise<Report> {
  const today = new Date().toISOString().slice(0, 10);
  const meta = REPORTS.find((r) => r.key === key)!;

  if (key === "revenue_month") {
    const [{ data: ledger }, { data: prof }] = await Promise.all([
      supabase.from("project_ledger").select("direction, kind, amount_cents, completed_on").eq("status", "completed").gte("completed_on", from).lte("completed_on", to).limit(20000),
      supabase.from("project_profitability").select("*").gte("contract_signed_on", from).lte("contract_signed_on", to),
    ]);
    const months = monthsBetween(from, to);
    const by = new Map(months.map((m) => [m, { signed: 0, contracts: 0, received: 0, refunded: 0, paid: 0 }]));
    for (const p of ((prof ?? []) as Record<string, unknown>[]).map(normalizeProfitability)) {
      const b = p.contract_signed_on ? by.get(month(p.contract_signed_on)) : null;
      if (b && p.revenue_cents != null) (b.signed += p.revenue_cents), b.contracts++;
    }
    for (const l of (ledger ?? []) as { direction: string; kind: string; amount_cents: number; completed_on: string }[]) {
      const b = by.get(month(l.completed_on));
      if (!b) continue;
      if (l.direction === "in") b.received += l.amount_cents;
      else if (l.kind === "refund") b.refunded += l.amount_cents;
      else b.paid += l.amount_cents;
    }
    const rows = months.map((m) => {
      const b = by.get(m)!;
      return [monthLabel(m), b.contracts, b.signed, b.received - b.refunded, b.paid, b.received - b.refunded - b.paid];
    });
    const sum = (i: number) => rows.reduce((a, r) => a + (r[i] as number), 0);
    return {
      key,
      title: meta.l,
      about: "Contracted revenue is Model Corp.'s revenue on contracts signed that month (the contract price, or the fee when a partner contractor holds the contract). Cash columns come from completed ledger entries.",
      columns: [
        { l: "Month", t: "text" },
        { l: "Contracts signed", t: "int" },
        { l: "Contracted revenue", t: "money" },
        { l: "Cash received (net of refunds)", t: "money" },
        { l: "Paid to contractors and vendors", t: "money" },
        { l: "Net cash", t: "money" },
      ],
      rows,
      total: ["Total", sum(1), sum(2), sum(3), sum(4), sum(5)],
    };
  }

  if (key === "revenue_project" || key === "expenses_project" || key === "profit") {
    const { data } = await supabase.from("project_profitability").select("*").neq("status", "cancelled");
    const rows0 = ((data ?? []) as Record<string, unknown>[]).map(normalizeProfitability).filter((p) => !p.contract_signed_on || inRange(p.contract_signed_on, from, to));
    if (key === "revenue_project") {
      const rows = rows0
        .filter((p) => p.revenue_cents != null)
        .sort((a, b) => (b.revenue_cents ?? 0) - (a.revenue_cents ?? 0))
        .map((p) => [p.name, STATUS_LABEL[p.status] ?? p.status, p.contract_signed_on, p.contract_price_cents, p.revenue_cents, p.received_cents - p.refunded_cents, p.customer_balance_cents]);
      const sum = (i: number) => rows.reduce((a, r) => a + ((r[i] as number) ?? 0), 0);
      return {
        key,
        title: meta.l,
        about: "Contracts signed in the date range. Revenue is the contract price, or Model Corp.'s fee when the partner contractor holds the contract. Balance is what is still owed to Model Corp.",
        columns: [
          { l: "Project", t: "text" },
          { l: "Status", t: "text" },
          { l: "Signed", t: "date" },
          { l: "Contract price", t: "money" },
          { l: "Revenue", t: "money" },
          { l: "Received", t: "money" },
          { l: "Balance due", t: "money" },
        ],
        rows,
        total: ["Total", null, null, sum(3), sum(4), sum(5), sum(6)],
      };
    }
    if (key === "expenses_project") {
      const rows = rows0
        .filter((p) => p.cost_lines > 0 || p.paid_out_cents > 0)
        .sort((a, b) => b.projected_cost_cents - a.projected_cost_cents)
        .map((p) => [p.name, STATUS_LABEL[p.status] ?? p.status, p.projected_cost_cents, p.committed_cost_cents, p.paid_out_cents, p.owed_to_vendors_cents]);
      const sum = (i: number) => rows.reduce((a, r) => a + ((r[i] as number) ?? 0), 0);
      return {
        key,
        title: meta.l,
        about: "Projected cost uses the agreed amount where a cost is committed and the budget otherwise. Paid out is completed payments to contractors and vendors.",
        columns: [
          { l: "Project", t: "text" },
          { l: "Status", t: "text" },
          { l: "Projected cost", t: "money" },
          { l: "Committed", t: "money" },
          { l: "Paid out", t: "money" },
          { l: "Still owed", t: "money" },
        ],
        rows,
        total: ["Total", null, sum(2), sum(3), sum(4), sum(5)],
      };
    }
    const rows = rows0
      .filter((p) => p.revenue_cents != null)
      .sort((a, b) => (b.gross_profit_cents ?? 0) - (a.gross_profit_cents ?? 0))
      .map((p) => {
        const actual = p.received_cents - p.refunded_cents - p.paid_out_cents;
        return [p.name, STATUS_LABEL[p.status] ?? p.status, p.revenue_cents, p.projected_cost_cents, p.gross_profit_cents, p.gross_margin, actual];
      });
    const sum = (i: number) => rows.reduce((a, r) => a + ((r[i] as number) ?? 0), 0);
    const rev = sum(2);
    return {
      key,
      title: meta.l,
      about: "Projected profit is revenue minus projected cost. Actual (cash) is money received minus refunds and payouts so far; it settles once every payment is in and every bill is paid.",
      columns: [
        { l: "Project", t: "text" },
        { l: "Status", t: "text" },
        { l: "Revenue", t: "money" },
        { l: "Projected cost", t: "money" },
        { l: "Projected profit", t: "money" },
        { l: "Margin", t: "pct" },
        { l: "Actual cash profit to date", t: "money" },
      ],
      rows,
      total: ["Total", null, rev, sum(3), sum(4), rev ? sum(4) / rev : null, sum(6)],
    };
  }

  if (key === "profit_service") {
    const [{ data }, { data: projs }, { data: cats }] = await Promise.all([
      supabase.from("project_profitability").select("*").neq("status", "cancelled"),
      supabase.from("projects").select("id, service_categories"),
      supabase.from("service_categories").select("key, label"),
    ]);
    const catsOf = new Map(((projs ?? []) as { id: string; service_categories: string[] | null }[]).map((p) => [p.id, p.service_categories?.length ? p.service_categories : ["remodeling"]]));
    const groups = new Map<string, { n: number; rev: number; cost: number; profit: number }>();
    for (const p of ((data ?? []) as Record<string, unknown>[]).map(normalizeProfitability)) {
      if (p.revenue_cents == null || (p.contract_signed_on && !inRange(p.contract_signed_on, from, to))) continue;
      // A project with several services is counted under its combination, so nothing is double counted.
      const k = [...(catsOf.get(p.project_id) ?? ["remodeling"])].sort().join("+");
      const g = groups.get(k) ?? { n: 0, rev: 0, cost: 0, profit: 0 };
      g.n += 1;
      g.rev += p.revenue_cents ?? 0;
      g.cost += p.projected_cost_cents;
      g.profit += p.gross_profit_cents ?? 0;
      groups.set(k, g);
    }
    const list = (cats ?? []) as { key: string; label: string }[];
    const rows = [...groups.entries()]
      .sort((a, b) => b[1].rev - a[1].rev)
      .map(([k, g]) => [k.split("+").map((c) => categoryLabel(c, list)).join(" + "), g.n, g.rev, g.cost, g.profit, g.rev ? g.profit / g.rev : null]);
    const sum = (i: number) => rows.reduce((a, r) => a + ((r[i] as number) ?? 0), 0);
    return {
      key,
      title: meta.l,
      about: "Projects grouped by the services they include (remodeling, SmartLiving, security, energy and so on), from the same revenue and cost figures as Gross profit. A project with several services appears under its combination.",
      columns: [
        { l: "Services", t: "text" },
        { l: "Projects", t: "int" },
        { l: "Revenue", t: "money" },
        { l: "Projected cost", t: "money" },
        { l: "Projected profit", t: "money" },
        { l: "Margin", t: "pct" },
      ],
      rows,
      total: ["Total", sum(1), sum(2), sum(3), sum(4), sum(2) ? sum(4) / sum(2) : null],
    };
  }

  if (key === "contractors") {
    const [{ data: subs }, { data: tasks }, { data: inv }, { data: cos }, { data: asg }] = await Promise.all([
      supabase.from("contractors").select("id, business_name, status"),
      supabase.from("project_tasks").select("contractor_id, status, due_on, completed_at, created_at").not("contractor_id", "is", null).gte("created_at", from).lte("created_at", to + "T23:59:59Z").limit(20000),
      supabase.from("contractor_invoices").select("contractor_id, status, amount_cents, created_at").gte("created_at", from).lte("created_at", to + "T23:59:59Z").limit(20000),
      supabase.from("change_orders").select("contractor_id, status, created_at").not("contractor_id", "is", null).gte("created_at", from).lte("created_at", to + "T23:59:59Z").limit(20000),
      supabase.from("project_assignments").select("contractor_id, status"),
    ]);
    const s = new Map<string, { jobs: number; tasks: number; done: number; onTime: number; late: number; overdue: number; blocked: number; cos: number; invoiced: number; paid: number }>();
    const get = (id: string) => s.get(id) ?? s.set(id, { jobs: 0, tasks: 0, done: 0, onTime: 0, late: 0, overdue: 0, blocked: 0, cos: 0, invoiced: 0, paid: 0 }).get(id)!;
    for (const a of (asg ?? []) as { contractor_id: string; status: string }[]) if (a.status !== "declined") get(a.contractor_id).jobs++;
    for (const t of (tasks ?? []) as { contractor_id: string; status: string; due_on: string | null; completed_at: string | null }[]) {
      const x = get(t.contractor_id);
      x.tasks++;
      if (t.status === "completed" || t.status === "approved") {
        x.done++;
        if (t.due_on && t.completed_at) t.completed_at.slice(0, 10) <= t.due_on ? x.onTime++ : x.late++;
      } else if (t.due_on && t.due_on < today) x.overdue++;
      if (t.status === "blocked") x.blocked++;
    }
    for (const c of (cos ?? []) as { contractor_id: string }[]) get(c.contractor_id).cos++;
    for (const i of (inv ?? []) as { contractor_id: string; status: string; amount_cents: number }[]) {
      if (i.status === "void" || i.status === "rejected") continue;
      get(i.contractor_id).invoiced += i.amount_cents;
      if (i.status === "paid") get(i.contractor_id).paid += i.amount_cents;
    }
    const names = new Map(((subs ?? []) as { id: string; business_name: string }[]).map((c) => [c.id, c.business_name]));
    const rows = [...s.entries()]
      .map(([id, x]) => [names.get(id) ?? "Removed contractor", x.jobs, x.tasks, x.done, x.onTime + x.late ? x.onTime / (x.onTime + x.late) : null, x.overdue, x.blocked, x.cos, x.invoiced, x.paid])
      .sort((a, b) => (b[2] as number) - (a[2] as number));
    return {
      key,
      title: meta.l,
      about: "Tasks, change orders and invoices created in the date range. On-time counts completed tasks that had a due date. Jobs counts all current assignments.",
      columns: [
        { l: "Contractor", t: "text" },
        { l: "Jobs", t: "int" },
        { l: "Tasks", t: "int" },
        { l: "Completed", t: "int" },
        { l: "On time", t: "pct" },
        { l: "Overdue now", t: "int" },
        { l: "Blocked now", t: "int" },
        { l: "Change orders", t: "int" },
        { l: "Invoiced", t: "money" },
        { l: "Paid", t: "money" },
      ],
      rows,
    };
  }

  if (key === "completion") {
    const { data } = await supabase.from("projects").select("id, name, room_type, start_on, completed_on, created_at, project_financials(contract_signed_on)").eq("status", "completed").gte("completed_on", from).lte("completed_on", to).order("completed_on", { ascending: false });
    const rows = ((data ?? []) as Record<string, unknown>[]).map((p) => {
      const signed = one(p.project_financials as { contract_signed_on: string | null } | null)?.contract_signed_on ?? null;
      const done = p.completed_on as string;
      return [p.name as string, signed, (p.start_on as string | null) ?? null, done, signed ? daysBetween(signed, done) : null, p.start_on ? daysBetween(p.start_on as string, done) : null, daysBetween(p.created_at as string, done)];
    });
    const avg = (i: number) => {
      const v = rows.map((r) => r[i]).filter((x): x is number => typeof x === "number");
      return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
    };
    return {
      key,
      title: meta.l,
      about: "Projects completed in the date range. Days are calendar days.",
      columns: [
        { l: "Project", t: "text" },
        { l: "Contract signed", t: "date" },
        { l: "Construction start", t: "date" },
        { l: "Completed", t: "date" },
        { l: "Signed → done", t: "days" },
        { l: "Start → done", t: "days" },
        { l: "First contact → done", t: "days" },
      ],
      rows,
      total: rows.length ? ["Average", null, null, null, avg(4), avg(5), avg(6)] : undefined,
    };
  }

  if (key === "delayed") {
    const [{ data: projs }, { data: ms }] = await Promise.all([
      supabase.from("projects").select("id, name, status, target_end_on, manager_id, profiles!projects_manager_id_fkey(full_name)").not("status", "in", "(completed,cancelled)").lt("target_end_on", today),
      supabase.from("project_milestones").select("project_id, title, planned_on, status, projects(name, status)").neq("status", "done").or(`status.eq.delayed,planned_on.lt.${today}`).limit(2000),
    ]);
    const rows: (string | number | null)[][] = [];
    for (const p of (projs ?? []) as Record<string, unknown>[]) {
      rows.push([p.name as string, STATUS_LABEL[p.status as string] ?? (p.status as string), "Past target completion", p.target_end_on as string, daysBetween(p.target_end_on as string, today), one(p.profiles as { full_name: string | null } | null)?.full_name ?? null]);
    }
    for (const m of (ms ?? []) as Record<string, unknown>[]) {
      const pr = one(m.projects as { name: string; status: string } | null);
      if (!pr || pr.status === "completed" || pr.status === "cancelled") continue;
      rows.push([pr.name, STATUS_LABEL[pr.status] ?? pr.status, `Milestone: ${m.title as string}${m.status === "delayed" ? " (marked delayed)" : ""}`, (m.planned_on as string | null) ?? null, m.planned_on ? Math.max(daysBetween(m.planned_on as string, today), 0) : null, null]);
    }
    rows.sort((a, b) => ((b[4] as number) ?? 0) - ((a[4] as number) ?? 0));
    return {
      key,
      title: meta.l,
      about: "Open projects past their target completion date, and milestones that are marked delayed or past their planned date. This is current status, not limited by the date range.",
      columns: [
        { l: "Project", t: "text" },
        { l: "Status", t: "text" },
        { l: "What's late", t: "text" },
        { l: "Was due", t: "date" },
        { l: "Days late", t: "days" },
        { l: "Manager", t: "text" },
      ],
      rows,
    };
  }

  if (key === "leads") {
    const { data } = await supabase.from("leads").select("status, source, created_at").gte("created_at", from).lte("created_at", to + "T23:59:59Z").limit(50000);
    const leads = (data ?? []) as { status: string; source: string | null; created_at: string }[];
    const months = monthsBetween(from, to);
    const rows: (string | number | null)[][] = months.map((m) => {
      const l = leads.filter((x) => month(x.created_at) === m);
      const won = l.filter((x) => x.status === "won").length;
      const consult = l.filter((x) => !["new", "contacted", "lost"].includes(x.status)).length;
      return [monthLabel(m), l.length, consult, won, l.filter((x) => x.status === "lost").length, l.length ? won / l.length : null];
    });
    const bySource = new Map<string, { n: number; won: number }>();
    for (const l of leads) {
      const k = l.source || "unknown";
      const b = bySource.get(k) ?? bySource.set(k, { n: 0, won: 0 }).get(k)!;
      b.n++;
      if (l.status === "won") b.won++;
    }
    for (const [k, b] of [...bySource.entries()].sort((a, b) => b[1].n - a[1].n)) rows.push([`Source: ${k}`, b.n, null, b.won, null, b.n ? b.won / b.n : null]);
    const won = leads.filter((x) => x.status === "won").length;
    return {
      key,
      title: meta.l,
      about: `Leads created in the date range, by the month they came in and by source. "Past first contact" means consultation scheduled or later (${["consult_scheduled", "consult_done", "proposal_sent", "won"].map((s) => LEAD_STATUS_LABEL[s] ?? s).join(", ")}, and the newer stages).`,
      columns: [
        { l: "Month / source", t: "text" },
        { l: "Leads", t: "int" },
        { l: "Past first contact", t: "int" },
        { l: "Won", t: "int" },
        { l: "Lost", t: "int" },
        { l: "Conversion", t: "pct" },
      ],
      rows,
      total: ["Total", leads.length, null, won, leads.filter((x) => x.status === "lost").length, leads.length ? won / leads.length : null],
    };
  }

  // satisfaction
  const { data } = await supabase.from("project_signoffs").select("rating, note, signer_name, signed_at, projects(name)").gte("signed_at", from).lte("signed_at", to + "T23:59:59Z").order("signed_at", { ascending: false });
  const rows = ((data ?? []) as Record<string, unknown>[]).map((r) => [one(r.projects as { name: string } | null)?.name ?? "Project", r.signed_at as string, (r.rating as number | null) ?? null, (r.note as string | null) ?? null]);
  const rated = rows.map((r) => r[2]).filter((x): x is number => typeof x === "number");
  return {
    key,
    title: meta.l,
    about: "Ratings homeowners gave (1–5) when they signed off the final walkthrough. Rating is optional, so unrated sign-offs are listed but not averaged.",
    columns: [
      { l: "Project", t: "text" },
      { l: "Signed off", t: "date" },
      { l: "Rating", t: "rating" },
      { l: "Comment", t: "text" },
    ],
    rows,
    total: rated.length ? [`Average of ${rated.length} rating${rated.length === 1 ? "" : "s"}`, null, Math.round((rated.reduce((a, b) => a + b, 0) / rated.length) * 10) / 10, null] : undefined,
  };
}

/** A cell as plain text for CSV (money in dollars, percents as numbers). */
export function csvCell(v: string | number | null, t: ColType) {
  if (v == null) return "";
  if (t === "money") return ((v as number) / 100).toFixed(2);
  if (t === "pct") return ((v as number) * 100).toFixed(1);
  if (t === "date") return String(v).slice(0, 10);
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(r: Report) {
  const head = r.columns.map((c) => csvCell(c.l + (c.t === "money" ? " ($)" : c.t === "pct" ? " (%)" : ""), "text")).join(",");
  const body = [...r.rows, ...(r.total ? [r.total] : [])].map((row) => row.map((v, i) => csvCell(v, r.columns[i].t)).join(","));
  return [head, ...body].join("\n") + "\n";
}
