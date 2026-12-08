import type { SupabaseClient } from "@supabase/supabase-js";

/** One thing on the admin dashboard that needs someone to act. */
export interface AttentionItem {
  group: "delayed" | "tasks" | "contractors" | "customers" | "change_orders" | "invoices" | "deadlines";
  title: string;
  detail?: string | null;
  href: string;
  /** For sorting: older or more overdue first. */
  weight: number;
}

export interface OpsSummary {
  attention: AttentionItem[];
  counts: { active: number; completed: number; upcoming: number; customers: number; contractors: number };
  /** Finance roles only. */
  money: {
    customerOutstandingCents: number;
    customerOverdueCents: number;
    contractorPendingCents: number;
    expensesCents: number;
    months: { m: string; contracted: number; received: number; paid: number }[];
  } | null;
  activity: { title: string; body: string | null; href: string | null; at: string }[];
}

export const ATTENTION_LABEL: Record<AttentionItem["group"], string> = {
  delayed: "Delayed projects",
  tasks: "Overdue and blocked tasks",
  contractors: "Contractor issues",
  customers: "Customers waiting on us",
  change_orders: "Change orders awaiting approval",
  invoices: "Invoices and payments",
  deadlines: "Upcoming deadlines",
};

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);
const days = (a: string, b: string) => Math.round((new Date(b.slice(0, 10) + "T12:00:00Z").getTime() - new Date(a.slice(0, 10) + "T12:00:00Z").getTime()) / 864e5);
const short = (d: string) => new Date(d.slice(0, 10) + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export async function loadOps(supabase: SupabaseClient, finance: boolean): Promise<OpsSummary> {
  const today = new Date().toISOString().slice(0, 10);
  const in7 = new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10);
  const in14 = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  const sixAgo = new Date();
  sixAgo.setUTCMonth(sixAgo.getUTCMonth() - 5, 1);
  const since = sixAgo.toISOString().slice(0, 10);

  const [projects, tasks, subs, creds, threads, warranty, walk, changeReq, cos, invoices, milestones, customers, notes, ledger, prof] = await Promise.all([
    supabase.from("projects").select("id, name, status, target_end_on"),
    supabase.from("project_tasks").select("id, project_id, title, status, due_on, blocked_reason, projects(name)").not("status", "in", "(completed,approved)").or(`due_on.lt.${today},status.eq.blocked`).limit(200),
    supabase.from("contractors").select("id, business_name, status, insurance_expires_on"),
    supabase.from("contractor_credentials").select("contractor_id, kind, expires_on, reviewed, storage_path, contractors(business_name, status)").limit(1000),
    supabase.rpc("my_threads"),
    supabase.from("warranty_requests").select("id, project_id, title, created_at, projects(name)").eq("status", "submitted").limit(50),
    supabase.from("walkthrough_items").select("project_id, projects(name)").eq("status", "open").limit(500),
    supabase.from("proposals").select("id, project_id, change_requested_at, projects(name)").not("change_requested_at", "is", null).in("status", ["sent", "viewed"]).limit(50),
    supabase.from("change_orders").select("id, project_id, number, title, status, customer_status, created_at, projects(name)").or("status.in.(submitted,under_review),customer_status.eq.pending").limit(100),
    supabase.from("contractor_invoices").select("id, project_id, amount_cents, status, created_at, contractors(business_name), projects(name)").in("status", ["submitted", "approved"]).limit(200),
    supabase.from("project_milestones").select("project_id, title, planned_on, projects(name, status)").neq("status", "done").gte("planned_on", today).lte("planned_on", in7).limit(50),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    supabase.from("notifications").select("title, body, href, created_at").order("created_at", { ascending: false }).limit(10),
    finance ? supabase.from("project_ledger").select("direction, kind, amount_cents, status, due_on, completed_on").or(`status.eq.scheduled,completed_on.gte.${since}`).limit(20000) : Promise.resolve({ data: null }),
    finance ? supabase.from("project_profitability").select("revenue_cents, contract_signed_on").gte("contract_signed_on", since) : Promise.resolve({ data: null }),
  ]);

  const items: AttentionItem[] = [];
  const pname = (v: unknown) => one(v as { name: string } | null)?.name ?? "Project";
  const allProjects = (projects.data ?? []) as { id: string; name: string; status: string; target_end_on: string | null }[];
  const open = allProjects.filter((p) => !["completed", "cancelled"].includes(p.status));

  for (const p of open) {
    if (p.target_end_on && p.target_end_on < today) items.push({ group: "delayed", title: p.name, detail: `${days(p.target_end_on, today)} days past target completion (${short(p.target_end_on)})`, href: `/app/projects/${p.id}`, weight: days(p.target_end_on, today) });
    else if (p.status === "on_hold") items.push({ group: "delayed", title: p.name, detail: "On hold", href: `/app/projects/${p.id}`, weight: 0 });
    else if (p.target_end_on && p.target_end_on <= in14) items.push({ group: "deadlines", title: p.name, detail: `Target completion ${short(p.target_end_on)}`, href: `/app/projects/${p.id}`, weight: -days(today, p.target_end_on) });
  }
  for (const t of (tasks.data ?? []) as Record<string, unknown>[]) {
    const blocked = t.status === "blocked";
    items.push({ group: "tasks", title: `${t.title as string} · ${pname(t.projects)}`, detail: blocked ? `Blocked${t.blocked_reason ? `: ${t.blocked_reason as string}` : ""}` : `Due ${short(t.due_on as string)}`, href: `/app/projects/${t.project_id as string}/jobsite?tab=tasks`, weight: t.due_on ? days(t.due_on as string, today) : 1 });
  }
  for (const c of (subs.data ?? []) as { id: string; business_name: string; status: string; insurance_expires_on: string | null }[]) {
    if (c.status === "pending") items.push({ group: "contractors", title: c.business_name, detail: "Waiting for document review and approval", href: `/app/contractors/${c.id}`, weight: 0 });
    else if (c.status === "verified" && c.insurance_expires_on && c.insurance_expires_on < today) items.push({ group: "contractors", title: c.business_name, detail: `Insurance on file expired ${short(c.insurance_expires_on)}`, href: `/app/contractors/${c.id}`, weight: days(c.insurance_expires_on, today) });
  }
  const credSeen = new Set<string>();
  for (const cr of (creds.data ?? []) as Record<string, unknown>[]) {
    const k = one(cr.contractors as { business_name: string; status: string } | null);
    if (!k || k.status !== "verified") continue;
    const key = `${cr.contractor_id}`;
    if (cr.expires_on && (cr.expires_on as string) < today && !credSeen.has(key)) {
      credSeen.add(key);
      items.push({ group: "contractors", title: k.business_name, detail: `A ${String(cr.kind).replace("_", " ")} document expired ${short(cr.expires_on as string)}`, href: `/app/contractors/${cr.contractor_id as string}`, weight: days(cr.expires_on as string, today) });
    } else if (!cr.reviewed && cr.storage_path && !credSeen.has(key)) {
      credSeen.add(key);
      items.push({ group: "contractors", title: k.business_name, detail: "Uploaded a document that needs review", href: `/app/contractors/${cr.contractor_id as string}`, weight: 0 });
    }
  }
  for (const t of (threads.data ?? []) as { project_id: string; project_name: string; channel: string; contractor_id: string | null; contractor_name: string | null; last_at: string; unread: number }[]) {
    if (!t.unread || t.channel === "internal") continue;
    const who = t.channel === "customer" ? "Homeowner" : t.contractor_name ?? "Contractor";
    items.push({
      group: t.channel === "customer" ? "customers" : "contractors",
      title: `${t.project_name} · ${who}`,
      detail: `${t.unread} unread message${t.unread === 1 ? "" : "s"}`,
      href: `/app/messages?p=${t.project_id}${t.contractor_id ? `&c=${t.contractor_id}` : ""}`,
      weight: days(t.last_at, today),
    });
  }
  for (const w of (warranty.data ?? []) as Record<string, unknown>[]) items.push({ group: "customers", title: `Warranty: ${w.title as string}`, detail: pname(w.projects), href: `/app/projects/${w.project_id as string}/progress?tab=closeout`, weight: days(w.created_at as string, today) });
  const walkBy = new Map<string, { name: string; n: number }>();
  for (const w of (walk.data ?? []) as Record<string, unknown>[]) {
    const b = walkBy.get(w.project_id as string) ?? walkBy.set(w.project_id as string, { name: pname(w.projects), n: 0 }).get(w.project_id as string)!;
    b.n++;
  }
  for (const [pid, b] of walkBy) items.push({ group: "customers", title: `${b.name} · walkthrough`, detail: `${b.n} punch item${b.n === 1 ? "" : "s"} open`, href: `/app/projects/${pid}/progress?tab=closeout`, weight: b.n });
  for (const p of (changeReq.data ?? []) as Record<string, unknown>[]) items.push({ group: "customers", title: `${pname(p.projects)} · proposal`, detail: "Homeowner asked for changes", href: `/app/projects/${p.project_id as string}/proposal`, weight: days(p.change_requested_at as string, today) });
  for (const c of (cos.data ?? []) as Record<string, unknown>[]) {
    const staffSide = c.status === "submitted" || c.status === "under_review";
    items.push({ group: "change_orders", title: `CO #${c.number as number} ${c.title as string}`, detail: `${pname(c.projects)} · ${staffSide ? "needs your review" : "waiting on homeowner"}`, href: `/app/projects/${c.project_id as string}/jobsite?tab=changes`, weight: days(c.created_at as string, today) });
  }
  let contractorPending = 0;
  for (const i of (invoices.data ?? []) as Record<string, unknown>[]) {
    contractorPending += i.amount_cents as number;
    if (i.status === "submitted") items.push({ group: "invoices", title: `${one(i.contractors as { business_name: string } | null)?.business_name ?? "Contractor"} invoice`, detail: `${pname(i.projects)} · awaiting review`, href: `/app/projects/${i.project_id as string}/jobsite?tab=invoices`, weight: days(i.created_at as string, today) });
  }
  for (const m of (milestones.data ?? []) as Record<string, unknown>[]) {
    const pr = one(m.projects as { name: string; status: string } | null);
    if (!pr || ["completed", "cancelled"].includes(pr.status)) continue;
    items.push({ group: "deadlines", title: m.title as string, detail: `${pr.name} · ${short(m.planned_on as string)}`, href: `/app/projects/${m.project_id as string}/progress`, weight: -days(today, m.planned_on as string) });
  }

  let money: OpsSummary["money"] = null;
  if (finance) {
    const months: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setUTCMonth(d.getUTCMonth() - i, 1);
      months.push(d.toISOString().slice(0, 7));
    }
    const by = new Map(months.map((m) => [m, { m, contracted: 0, received: 0, paid: 0 }]));
    let outstanding = 0;
    let overdue = 0;
    let expenses = 0;
    for (const l of (ledger.data ?? []) as { direction: string; kind: string; amount_cents: number; status: string; due_on: string | null; completed_on: string | null }[]) {
      if (l.status === "scheduled" && l.direction === "in") {
        outstanding += l.amount_cents;
        if (l.due_on && l.due_on < today) overdue += l.amount_cents;
      }
      if (l.status === "completed" && l.completed_on) {
        const b = by.get(l.completed_on.slice(0, 7));
        if (!b) continue;
        if (l.direction === "in") b.received += l.amount_cents;
        else if (l.kind === "refund") b.received -= l.amount_cents;
        else (b.paid += l.amount_cents), (expenses += l.amount_cents);
      }
    }
    for (const p of (prof.data ?? []) as { revenue_cents: number | null; contract_signed_on: string | null }[]) {
      const b = p.contract_signed_on ? by.get(p.contract_signed_on.slice(0, 7)) : null;
      if (b && p.revenue_cents) b.contracted += Number(p.revenue_cents);
    }
    if (overdue > 0) items.push({ group: "invoices", title: "Customer payments overdue", detail: `${(overdue / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} past due in the ledger`, href: "/app/reports?r=revenue_project", weight: 30 });
    money = { customerOutstandingCents: outstanding, customerOverdueCents: overdue, contractorPendingCents: contractorPending, expensesCents: expenses, months: [...by.values()] };
  }

  items.sort((a, b) => b.weight - a.weight);
  return {
    attention: items,
    counts: {
      active: open.filter((p) => ["contracted", "scheduled", "in_progress", "on_hold", "final_inspection"].includes(p.status)).length,
      completed: allProjects.filter((p) => p.status === "completed").length,
      upcoming: open.filter((p) => ["contracted", "scheduled"].includes(p.status)).length,
      customers: customers.count ?? 0,
      contractors: ((subs.data ?? []) as { status: string }[]).filter((c) => c.status === "verified").length,
    },
    money,
    activity: ((notes.data ?? []) as { title: string; body: string | null; href: string | null; created_at: string }[]).map((n) => ({ title: n.title, body: n.body, href: n.href, at: n.created_at })),
  };
}
