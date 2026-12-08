import "server-only";
import { loadOps } from "./attention";
import type { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { MEASUREMENT_LABEL, feetInches } from "@/lib/projects/types";
import type {
  ActivityItem,
  ContractorDashboardData,
  CustomerDashboardData,
  FinanceSummary,
  JobState,
  MeasurementSummary,
  ProjectSummary,
  StaffDashboardData,
} from "./types";
import { normalizeProfitability, type Profitability } from "@/lib/finance/types";

type DB = Awaited<ReturnType<typeof createClient>>;

const RANK = { verified: 3, manual: 2, ai_estimate: 1 } as const;

interface ProjectJoinRow {
  id: string;
  name: string;
  room_type: string;
  status: string;
  channel: "marketplace" | "company_managed";
  budget_min: number | null;
  budget_max: number | null;
  property_address: string | null;
  created_at: string;
  updated_at: string;
  photos: { id: string; kind: string; storage_path: string; created_at: string }[] | null;
  room_analyses: { id: string; status: JobState; created_at: string }[] | null;
  redesigns: { id: string; status: string; masked: boolean; prompt: string; created_at: string }[] | null;
  design_versions: { id: string; name: string; created_at: string }[] | null;
  estimates: { id: string; total_cents: number; status: string; created_at: string }[] | null;
  measurements: { id: string; label: string; value_m: number; source: MeasurementSummary["source"]; created_at: string }[] | null;
}

const PROJECT_SELECT = `id, name, room_type, status, channel, budget_min, budget_max, property_address, created_at, updated_at,
  photos(id, kind, storage_path, created_at),
  room_analyses(id, status, created_at),
  redesigns(id, status, masked, prompt, created_at),
  design_versions!design_versions_project_id_fkey(id, name, created_at),
  estimates(id, total_cents, status, created_at),
  measurements(id, label, value_m, source, created_at)`;

const desc = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);

function summarize(row: ProjectJoinRow, coverUrl: string | null): ProjectSummary {
  const photos = row.photos ?? [];
  const analyses = [...(row.room_analyses ?? [])].sort(desc);
  const estimates = [...(row.estimates ?? [])].sort(desc);
  // Best measurement per label: highest-trust source, then newest.
  const best = new Map<string, MeasurementSummary & { created_at: string }>();
  for (const m of row.measurements ?? []) {
    const cur = best.get(m.label);
    if (!cur || RANK[m.source] > RANK[cur.source] || (RANK[m.source] === RANK[cur.source] && m.created_at > cur.created_at)) {
      best.set(m.label, { label: m.label, value_m: Number(m.value_m), source: m.source, created_at: m.created_at });
    }
  }
  const latestOk = analyses.find((a) => a.status === "succeeded");
  return {
    id: row.id,
    name: row.name,
    room_type: row.room_type,
    status: row.status,
    channel: row.channel,
    budget_min: row.budget_min,
    budget_max: row.budget_max,
    property_address: row.property_address,
    created_at: row.created_at,
    updated_at: row.updated_at,
    coverUrl,
    photoCount: photos.filter((p) => p.kind === "existing").length,
    inspirationCount: photos.filter((p) => p.kind === "inspiration").length,
    analysis: latestOk ? "succeeded" : analyses[0]?.status ?? "none",
    redesignCount: (row.redesigns ?? []).filter((r) => r.status === "succeeded").length,
    versionCount: (row.design_versions ?? []).length,
    estimate: estimates[0] ? { total_cents: estimates[0].total_cents, status: estimates[0].status } : null,
    measurements: [...best.values()].map(({ label, value_m, source }) => ({ label, value_m, source })),
  };
}

function activityFor(row: ProjectJoinRow): ActivityItem[] {
  const base = { projectId: row.id, projectName: row.name };
  const out: ActivityItem[] = [{ ...base, id: `p-${row.id}`, at: row.created_at, kind: "project", text: "Project created" }];
  // Photos uploaded together collapse into one entry per minute.
  const byMinute = new Map<string, { at: string; n: number; kind: string }>();
  for (const p of row.photos ?? []) {
    const k = `${p.kind}-${p.created_at.slice(0, 16)}`;
    const cur = byMinute.get(k);
    byMinute.set(k, { at: cur?.at ?? p.created_at, n: (cur?.n ?? 0) + 1, kind: p.kind });
  }
  for (const [k, v] of byMinute) {
    out.push({ ...base, id: `ph-${row.id}-${k}`, at: v.at, kind: "photo", text: `Uploaded ${v.n} ${v.kind === "inspiration" ? "inspiration image" : "photo"}${v.n === 1 ? "" : "s"}` });
  }
  for (const a of row.room_analyses ?? []) {
    if (a.status === "queued" || a.status === "running") continue;
    out.push({ ...base, id: `a-${a.id}`, at: a.created_at, kind: "analysis", text: a.status === "failed" ? "Room analysis failed" : "AI room analysis completed", failed: a.status === "failed" });
  }
  for (const r of row.redesigns ?? []) {
    if (r.status !== "succeeded" && r.status !== "failed") continue;
    const p = r.prompt.length > 60 ? r.prompt.slice(0, 57) + "…" : r.prompt;
    out.push({ ...base, id: `r-${r.id}`, at: r.created_at, kind: "redesign", text: r.status === "failed" ? `Redesign failed: “${p}”` : `${r.masked ? "Area redesign" : "Redesign"}: “${p}”`, failed: r.status === "failed" });
  }
  for (const m of row.measurements ?? []) {
    if (m.source === "ai_estimate") continue;
    out.push({ ...base, id: `m-${m.id}`, at: m.created_at, kind: "measurement", text: `${MEASUREMENT_LABEL[m.label] ?? m.label} set to ${feetInches(Number(m.value_m))}${m.source === "verified" ? " (verified on site)" : ""}` });
  }
  for (const v of row.design_versions ?? []) out.push({ ...base, id: `d-${v.id}`, at: v.created_at, kind: "design", text: `3D design saved: ${v.name}` });
  for (const e of row.estimates ?? [])
    out.push({ ...base, id: `e-${e.id}`, at: e.created_at, kind: "estimate", text: `Estimate ${(e.total_cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })} (${e.status.replace(/_/g, " ")})` });
  return out;
}

async function signCovers(supabase: DB, rows: ProjectJoinRow[]) {
  const covers = rows
    .map((r) => ({ id: r.id, path: [...(r.photos ?? [])].filter((p) => p.kind === "existing").sort((a, b) => a.created_at.localeCompare(b.created_at))[0]?.storage_path }))
    .filter((c): c is { id: string; path: string } => Boolean(c.path));
  const map = new Map<string, string>();
  if (!covers.length) return map;
  const { data } = await supabase.storage.from("project-media").createSignedUrls(covers.map((c) => c.path), 3600);
  data?.forEach((s, i) => s.signedUrl && map.set(covers[i].id, s.signedUrl));
  return map;
}

export async function loadProjects(supabase: DB) {
  const { data, error } = await supabase.from("projects").select(PROJECT_SELECT).order("updated_at", { ascending: false });
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as ProjectJoinRow[];
  const covers = await signCovers(supabase, rows);
  return { rows, projects: rows.map((r) => summarize(r, covers.get(r.id) ?? null)) };
}

export async function loadCustomerDashboard(
  supabase: DB,
  userId: string,
  profile: { full_name: string | null; phone: string | null } | null
): Promise<CustomerDashboardData> {
  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const [{ rows, projects }, usage] = await Promise.all([
    loadProjects(supabase),
    supabase.from("ai_usage").select("operation").eq("user_id", userId).gte("created_at", monthStart.toISOString()),
  ]);
  const ops = usage.data ?? [];
  const active = rows.filter((r) => !["cancelled"].includes(r.status)).slice(0, 10);
  const ids = active.map((r) => r.id);
  const nameOf = (id: string) => active.find((r) => r.id === id)?.name ?? "Project";
  const attention: CustomerDashboardData["attention"] = [];
  let upcoming: CustomerDashboardData["upcoming"] = [];
  let updates: CustomerDashboardData["updates"] = [];
  if (ids.length) {
    const [designs, fixed, ms, ups, ...cos] = await Promise.all([
      supabase.from("design_versions").select("project_id, name").in("project_id", ids).not("approval_requested_at", "is", null),
      supabase.from("walkthrough_items").select("project_id").in("project_id", ids).eq("status", "fixed"),
      supabase.from("project_milestones").select("project_id, title, planned_on, status").in("project_id", ids).neq("status", "done").order("planned_on", { ascending: true, nullsFirst: false }).limit(6),
      supabase.from("project_updates").select("project_id, title, created_at").in("project_id", ids).order("created_at", { ascending: false }).limit(5),
      ...active.filter((r) => ["contracted", "in_progress", "completed"].includes(r.status)).map((r) => supabase.rpc("customer_change_orders", { p_project: r.id }).then((x) => ({ id: r.id, rows: (x.data ?? []) as { customer_status: string }[] }))),
    ]);
    for (const d of (designs.data ?? []) as { project_id: string; name: string }[]) attention.push({ label: `Approve the design “${d.name}” · ${nameOf(d.project_id)}`, href: `/app/projects/${d.project_id}/progress?tab=design` });
    for (const c of cos as { id: string; rows: { customer_status: string }[] }[]) {
      const n = c.rows.filter((r) => r.customer_status === "pending").length;
      if (n) attention.push({ label: `${n} change order${n === 1 ? "" : "s"} to review · ${nameOf(c.id)}`, href: `/app/projects/${c.id}/changes` });
    }
    const fixedBy = new Map<string, number>();
    for (const f of (fixed.data ?? []) as { project_id: string }[]) fixedBy.set(f.project_id, (fixedBy.get(f.project_id) ?? 0) + 1);
    for (const [pid, n] of fixedBy) attention.push({ label: `${n} walkthrough item${n === 1 ? "" : "s"} fixed, check and accept · ${nameOf(pid)}`, href: `/app/projects/${pid}/progress?tab=closeout` });
    upcoming = ((ms.data ?? []) as { project_id: string; title: string; planned_on: string | null; status: string }[]).map((m) => ({ projectId: m.project_id, projectName: nameOf(m.project_id), title: m.title, planned_on: m.planned_on, status: m.status }));
    updates = ((ups.data ?? []) as { project_id: string; title: string; created_at: string }[]).map((u) => ({ projectId: u.project_id, projectName: nameOf(u.project_id), title: u.title, created_at: u.created_at }));
  }
  return {
    attention,
    upcoming,
    updates,
    firstName: profile?.full_name?.trim().split(/\s+/)[0] ?? null,
    projects,
    activity: rows.flatMap(activityFor).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 14),
    account: { hasName: Boolean(profile?.full_name?.trim()), hasPhone: Boolean(profile?.phone?.trim()) },
    aiThisMonth: {
      analyses: ops.filter((o) => o.operation === "room_analysis").length,
      redesigns: ops.filter((o) => o.operation === "redesign").length,
    },
    ai: { analysis: integrations.anthropic(), redesign: integrations.imageProvider() },
  };
}

export async function loadStaffDashboard(supabase: DB, profile: { full_name: string | null; role: string }): Promise<StaffDashboardData> {
  const now = new Date();
  const d7 = new Date(now.getTime() - 7 * 864e5).toISOString();
  const d14 = new Date(now.getTime() - 14 * 864e5).toISOString();
  const in14 = new Date(now.getTime() + 14 * 864e5).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();

  const finance = profile.role === "owner" || profile.role === "admin";
  const [leads, recent, appts, proposals, projects, pending, profit, ops] = await Promise.all([
    supabase.from("leads").select("status, created_at"),
    supabase.from("leads").select("id, full_name, city, region, source, status, created_at").order("created_at", { ascending: false }).limit(8),
    supabase
      .from("appointments")
      .select("id, kind, starts_at, ends_at, location, leads(full_name), projects(name)")
      .eq("status", "scheduled")
      .gte("starts_at", now.toISOString())
      .lte("starts_at", in14)
      .order("starts_at")
      .limit(8),
    supabase.from("proposals").select("id, project_id, status, revision, sent_at, signed_at, created_at, projects(name)").order("created_at", { ascending: false }).limit(6),
    supabase.from("projects").select("status, channel"),
    supabase.from("contractors").select("id", { count: "exact", head: true }).eq("status", "pending"),
    finance ? supabase.from("project_profitability").select("*").neq("status", "cancelled") : Promise.resolve({ data: null }),
    loadOps(supabase, finance),
  ]);

  const leadsByStatus: Record<string, number> = {};
  let newLeads7d = 0;
  let newLeadsPrev7d = 0;
  let wonThisMonth = 0;
  for (const l of leads.data ?? []) {
    leadsByStatus[l.status] = (leadsByStatus[l.status] ?? 0) + 1;
    if (l.created_at >= d7) newLeads7d++;
    else if (l.created_at >= d14) newLeadsPrev7d++;
  }
  // "Won this month" counts signed proposals, which carry a date.
  for (const p of proposals.data ?? []) if (p.status === "approved" && p.signed_at && p.signed_at >= monthStart) wonThisMonth++;

  const projectsByStatus: Record<string, number> = {};
  const projectsByChannel = { marketplace: 0, company_managed: 0 };
  for (const p of projects.data ?? []) {
    projectsByStatus[p.status] = (projectsByStatus[p.status] ?? 0) + 1;
    projectsByChannel[p.channel as keyof typeof projectsByChannel]++;
  }

  const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

  return {
    firstName: profile.full_name?.trim().split(/\s+/)[0] ?? null,
    role: profile.role,
    leadsByStatus,
    newLeads7d,
    newLeadsPrev7d,
    recentLeads: recent.data ?? [],
    upcoming: (appts.data ?? []).map((a) => ({
      id: a.id,
      kind: a.kind,
      starts_at: a.starts_at,
      ends_at: a.ends_at,
      location: a.location,
      leadName: one(a.leads as { full_name: string } | { full_name: string }[] | null)?.full_name ?? null,
      projectName: one(a.projects as { name: string } | { name: string }[] | null)?.name ?? null,
    })),
    proposals: (proposals.data ?? []).map((p) => ({
      id: p.id,
      projectId: p.project_id as string,
      status: p.status,
      revision: p.revision,
      sent_at: p.sent_at,
      signed_at: p.signed_at,
      created_at: p.created_at,
      projectName: one(p.projects as { name: string } | { name: string }[] | null)?.name ?? null,
    })),
    projectsByStatus,
    projectsByChannel,
    wonThisMonth,
    contractorsPending: pending.count ?? 0,
    ops,
    finance: finance ? summarizeFinance(((profit.data ?? []) as Record<string, unknown>[]).map(normalizeProfitability)) : null,
  };
}

export function summarizeFinance(rows: Profitability[]): FinanceSummary {
  // Revenue is Model Corp.'s: the contract price, or the fee on partner-held contracts.
  const priced = rows.filter((r) => r.revenue_cents != null);
  const sum = (f: (r: Profitability) => number) => priced.reduce((a, r) => a + f(r), 0);
  const revenueCents = sum((r) => r.revenue_cents ?? 0);
  const grossProfitCents = sum((r) => r.gross_profit_cents ?? 0);
  return {
    contracted: priced.length,
    revenueCents,
    projectedCostCents: sum((r) => r.projected_cost_cents),
    grossProfitCents,
    margin: revenueCents ? grossProfitCents / revenueCents : null,
    receivedCents: sum((r) => r.received_cents - r.refunded_cents),
    customerBalanceCents: sum((r) => Math.max(r.customer_balance_cents ?? 0, 0)),
    paidOutCents: rows.reduce((a, r) => a + r.paid_out_cents, 0),
    owedToVendorsCents: rows.reduce((a, r) => a + r.owed_to_vendors_cents, 0),
    projects: priced
      .filter((r) => r.status !== "completed")
      .sort((a, b) => (b.contract_price_cents ?? 0) - (a.contract_price_cents ?? 0))
      .slice(0, 6)
      .map((r) => ({
        id: r.project_id,
        name: r.name,
        status: r.status,
        priceCents: r.contract_price_cents ?? 0,
        profitCents: r.gross_profit_cents ?? 0,
        margin: r.gross_margin,
        balanceCents: r.customer_balance_cents ?? 0,
      })),
  };
}

export async function loadContractorDashboard(supabase: DB, userId: string, profile: { full_name: string | null } | null): Promise<ContractorDashboardData> {
  const { data: biz } = await supabase.from("contractors").select("id, business_name, status, verified_at, specialties").eq("profile_id", userId).maybeSingle();
  if (!biz) return { firstName: profile?.full_name?.split(" ")[0] ?? null, business: null, credentials: [], invitations: [], quotes: [], jobs: [], tasks: [], changeOrders: [], invoices: [], activity: [] };
  const [creds, inv, quotes, jobs, tasks, cos, invoices, notes] = await Promise.all([
    supabase.from("contractor_credentials").select("id, kind, expires_on, reviewed").eq("contractor_id", biz.id),
    // Contractors can't read projects directly; this returns names for their own invitations only.
    supabase.rpc("my_bid_requests"),
    supabase.from("quotes").select("id, status, total_cents, created_at, project_id").eq("contractor_id", biz.id).order("created_at", { ascending: false }),
    supabase.rpc("my_jobs"),
    supabase.from("project_tasks").select("id, project_id, title, status, due_on").eq("contractor_id", biz.id).not("status", "in", "(approved)").order("due_on", { ascending: true, nullsFirst: false }).limit(50),
    supabase.from("change_orders").select("id, project_id, number, title, status, customer_status").eq("contractor_id", biz.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("contractor_invoices").select("id, project_id, amount_cents, status, created_at").eq("contractor_id", biz.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("notifications").select("id, title, href, created_at, read_at").order("created_at", { ascending: false }).limit(8),
  ]);
  const jobRows = (jobs.data ?? []) as { project_id: string; name: string; property_address: string | null; assignment_status: string; open_tasks: number; overdue_tasks: number; today_report: boolean }[];
  const invRows = (inv.data ?? []) as { assignment_id: string; project_id: string; project_name: string; status: string; invited_at: string }[];
  return {
    firstName: profile?.full_name?.split(" ")[0] ?? null,
    business: { name: biz.business_name, status: biz.status, verified_at: biz.verified_at, specialties: biz.specialties ?? [] },
    credentials: creds.data ?? [],
    invitations: invRows.map((i) => ({ id: i.assignment_id, status: i.status, created_at: i.invited_at, projectName: i.project_name })),
    quotes: (quotes.data ?? []).map((q) => ({ id: q.id, status: q.status, total_cents: q.total_cents, created_at: q.created_at, projectName: invRows.find((i) => i.project_id === q.project_id)?.project_name ?? null })),
    jobs: jobRows.map((j) => ({ projectId: j.project_id, name: j.name, address: j.property_address, status: j.assignment_status, openTasks: Number(j.open_tasks), overdueTasks: Number(j.overdue_tasks), todayReport: !!j.today_report })),
    tasks: ((tasks.data ?? []) as { id: string; project_id: string; title: string; status: string; due_on: string | null }[]).map((t) => ({ id: t.id, projectId: t.project_id, title: t.title, status: t.status, due_on: t.due_on })),
    changeOrders: ((cos.data ?? []) as { id: string; project_id: string; number: number; title: string; status: string; customer_status: string }[]).map((c) => ({ id: c.id, projectId: c.project_id, number: c.number, title: c.title, status: c.status, customer_status: c.customer_status })),
    invoices: ((invoices.data ?? []) as { id: string; project_id: string; amount_cents: number; status: string; created_at: string }[]).map((i) => ({ id: i.id, projectId: i.project_id, amount_cents: Number(i.amount_cents), status: i.status, created_at: i.created_at })),
    activity: ((notes.data ?? []) as { id: string; title: string; href: string | null; created_at: string; read_at: string | null }[]).map((n) => ({ id: n.id, title: n.title, href: n.href, created_at: n.created_at, read: !!n.read_at })),
  };
}
