import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { CO_COLUMNS, INVOICE_COLUMNS, REPORT_COLUMNS, TASK_COLUMNS, type ChangeOrderRow, type ContractorMoney, type InvoiceRow, type ReportRow, type TaskRow } from "./types";

/**
 * Everything for one project's jobsite view. Row-level security decides what
 * comes back: a contractor gets its own tasks, reports, change orders and
 * invoices; staff get all of them.
 */
export async function loadJobsite(supabase: SupabaseClient, projectId: string) {
  const [tasks, reports, orders, invoices] = await Promise.all([
    supabase.from("project_tasks").select(TASK_COLUMNS).eq("project_id", projectId).order("status", { ascending: true }).order("due_on", { ascending: true, nullsFirst: false }).order("sort"),
    supabase.from("daily_reports").select(REPORT_COLUMNS).eq("project_id", projectId).order("report_date", { ascending: false }).limit(120),
    supabase.from("change_orders").select(CO_COLUMNS).eq("project_id", projectId).order("number", { ascending: false }),
    supabase.from("contractor_invoices").select(INVOICE_COLUMNS).eq("project_id", projectId).order("created_at", { ascending: false }),
  ]);
  const t = (tasks.data ?? []) as TaskRow[];
  const r = (reports.data ?? []) as ReportRow[];
  const c = ((orders.data ?? []) as ChangeOrderRow[]).map((x) => ({ ...x, labor_cents: Number(x.labor_cents), material_cents: Number(x.material_cents), customer_price_cents: x.customer_price_cents == null ? null : Number(x.customer_price_cents) }));
  const i = ((invoices.data ?? []) as InvoiceRow[]).map((x) => ({ ...x, amount_cents: Number(x.amount_cents) }));

  // Task order: blocked and review-needed first, approved last.
  const RANK: Record<string, number> = { blocked: 0, completed: 1, awaiting_inspection: 1, in_progress: 2, assigned: 3, not_started: 4, approved: 9 };
  t.sort((a, b) => (RANK[a.status] ?? 5) - (RANK[b.status] ?? 5) || (a.due_on ?? "9999").localeCompare(b.due_on ?? "9999"));

  const urls = await signPaths(supabase, [...t.flatMap((x) => x.photo_paths), ...r.flatMap((x) => x.photo_paths), ...c.flatMap((x) => x.photo_paths), ...i.flatMap((x) => x.file_paths)]);
  const error = tasks.error?.message ?? reports.error?.message ?? orders.error?.message ?? invoices.error?.message ?? null;
  return { tasks: t, reports: r, orders: c, invoices: i, urls, error };
}

export async function signPaths(supabase: SupabaseClient, paths: string[]): Promise<Record<string, string>> {
  const unique = [...new Set(paths.filter(Boolean))].slice(0, 400);
  if (!unique.length) return {};
  const { data } = await supabase.storage.from("project-media").createSignedUrls(unique, 3600);
  const out: Record<string, string> = {};
  for (const d of data ?? []) if (d.signedUrl && d.path) out[d.path] = d.signedUrl;
  return out;
}

export async function loadContractorMoney(supabase: SupabaseClient, projectId: string, contractorId?: string | null): Promise<ContractorMoney | null> {
  const { data, error } = await supabase.rpc("contractor_money", { p_project: projectId, p_contractor: contractorId ?? null });
  if (error || !data) return null;
  const m = data as Record<string, number | null>;
  const n = (v: number | null | undefined) => (v == null ? null : Number(v));
  return { agreed_cents: n(m.agreed_cents), changes_cents: n(m.changes_cents) ?? 0, invoiced_cents: n(m.invoiced_cents) ?? 0, approved_cents: n(m.approved_cents) ?? 0, paid_cents: n(m.paid_cents) ?? 0, remaining_cents: n(m.remaining_cents) };
}
