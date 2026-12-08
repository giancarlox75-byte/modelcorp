export const TASK_STATUS: Record<string, { l: string; tone: "default" | "solid" | "warn" | "ok" }> = {
  not_started: { l: "Not started", tone: "default" },
  assigned: { l: "Assigned", tone: "default" },
  in_progress: { l: "In progress", tone: "solid" },
  blocked: { l: "Blocked", tone: "warn" },
  awaiting_inspection: { l: "Awaiting inspection", tone: "warn" },
  completed: { l: "Completed · needs review", tone: "warn" },
  approved: { l: "Approved", tone: "ok" },
};
export const TASK_PRIORITY: Record<string, string> = { low: "Low", normal: "Normal", high: "High", urgent: "Urgent" };

export const CO_STATUS: Record<string, string> = { submitted: "Submitted", under_review: "Under review", approved: "Approved", rejected: "Rejected", withdrawn: "Withdrawn" };
export const CO_CUSTOMER: Record<string, string> = { not_required: "No customer approval needed", pending: "Waiting for customer", approved: "Customer approved", declined: "Customer declined" };
export const INVOICE_STATUS: Record<string, string> = { submitted: "Submitted", approved: "Approved for payment", rejected: "Rejected", paid: "Paid", void: "Void" };

export interface TaskRow {
  id: string;
  project_id: string;
  title: string;
  description: string | null;
  contractor_id: string | null;
  status: string;
  priority: string;
  start_on: string | null;
  due_on: string | null;
  acknowledged_at: string | null;
  blocked_reason: string | null;
  completion_notes: string | null;
  completed_at: string | null;
  photo_paths: string[];
  approved_at: string | null;
  review_note: string | null;
  updated_at: string;
}
export const TASK_COLUMNS = "id, project_id, title, description, contractor_id, status, priority, start_on, due_on, acknowledged_at, blocked_reason, completion_notes, completed_at, photo_paths, approved_at, review_note, updated_at";

export interface ReportRow {
  id: string;
  project_id: string;
  contractor_id: string | null;
  author_id: string;
  report_date: string;
  workers_count: number | null;
  workers: string | null;
  work_completed: string | null;
  materials_used: string | null;
  materials_delivered: string | null;
  problems: string | null;
  delays: string | null;
  safety: string | null;
  notes: string | null;
  weather: string | null;
  photo_paths: string[];
  status: "draft" | "submitted";
  submitted_at: string | null;
  reviewed_at: string | null;
}
export const REPORT_COLUMNS = "id, project_id, contractor_id, author_id, report_date, workers_count, workers, work_completed, materials_used, materials_delivered, problems, delays, safety, notes, weather, photo_paths, status, submitted_at, reviewed_at";

export interface ChangeOrderRow {
  id: string;
  project_id: string;
  number: number;
  contractor_id: string | null;
  title: string;
  description: string;
  reason: string | null;
  labor_cents: number;
  material_cents: number;
  schedule_days: number;
  photo_paths: string[];
  status: string;
  customer_price_cents: number | null;
  customer_status: string;
  customer_signer_name: string | null;
  customer_decided_at: string | null;
  review_note: string | null;
  reviewed_at: string | null;
  booked_at: string | null;
  created_at: string;
}
export const CO_COLUMNS = "id, project_id, number, contractor_id, title, description, reason, labor_cents, material_cents, schedule_days, photo_paths, status, customer_price_cents, customer_status, customer_signer_name, customer_decided_at, review_note, reviewed_at, booked_at, created_at";

export interface InvoiceRow {
  id: string;
  project_id: string;
  contractor_id: string;
  invoice_number: string | null;
  description: string;
  amount_cents: number;
  due_on: string | null;
  file_paths: string[];
  status: string;
  review_note: string | null;
  reviewed_at: string | null;
  paid_on: string | null;
  created_at: string;
}
export const INVOICE_COLUMNS = "id, project_id, contractor_id, invoice_number, description, amount_cents, due_on, file_paths, status, review_note, reviewed_at, paid_on, created_at";

export interface ContractorMoney {
  agreed_cents: number | null;
  changes_cents: number;
  invoiced_cents: number;
  approved_cents: number;
  paid_cents: number;
  remaining_cents: number | null;
}

export const money = (cents: number | null | undefined) =>
  cents == null ? "—" : (Number(cents) / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: Number(cents) % 100 ? 2 : 0 });

/** "$1,234.50" or "1234.5" → cents; null when blank or invalid. */
export function toCents(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").replace(/[$,\s]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

export const shortDate = (d: string | null | undefined) => (d ? new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "");
