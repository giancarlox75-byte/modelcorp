/**
 * Project financials: how much a renovation sells for, what it costs
 * Model Corp. to deliver, and what has been received and paid.
 * Mirrors supabase/migrations/0002_design_build.sql. Owner and admin only.
 */

export type DeliveryModel = "partner_gc_prime" | "modelcorp_prime";
export type CostCategory =
  | "general_contractor"
  | "subcontractor_labor"
  | "materials"
  | "fixtures"
  | "demolition"
  | "disposal"
  | "transportation"
  | "permits"
  | "project_management"
  | "insurance"
  | "equipment"
  | "other";
export type CostStatus = "estimated" | "committed" | "invoiced" | "paid" | "void";
export type LedgerDirection = "in" | "out";
export type LedgerStatus = "scheduled" | "completed" | "cancelled";
export type LedgerKind = "deposit" | "progress" | "final" | "change_order" | "fee" | "refund" | "payout" | "expense";

export const FINANCE_ROLES = ["owner", "admin"] as const;
export const isFinanceRole = (role: string | null | undefined) => role === "owner" || role === "admin";

export const DELIVERY: Record<DeliveryModel, { l: string; short: string; detail: string }> = {
  partner_gc_prime: {
    l: "Partner GC is prime contractor",
    short: "Partner GC prime",
    detail: "A licensed general contractor holds the construction contract, permits and insurance. Model Corp. handles design, sales and coordination.",
  },
  modelcorp_prime: {
    l: "Model Corp. is prime contractor",
    short: "Model Corp. prime",
    detail: "Model Corp. holds the construction contract and hires licensed subcontractors. Requires Model Corp.'s own contractor license and insurance where the work is done.",
  },
};

export const CATEGORY_LABEL: Record<CostCategory, string> = {
  general_contractor: "General contractor",
  subcontractor_labor: "Subcontractor labor",
  materials: "Materials",
  fixtures: "Fixtures",
  demolition: "Demolition",
  disposal: "Disposal",
  transportation: "Transportation",
  permits: "Permits",
  project_management: "Project management",
  insurance: "Insurance",
  equipment: "Equipment",
  other: "Other",
};
export const CATEGORIES = Object.keys(CATEGORY_LABEL) as CostCategory[];

export const COST_STATUS: Record<CostStatus, { l: string; detail: string }> = {
  estimated: { l: "Estimated", detail: "Planned amount, no agreement yet" },
  committed: { l: "Committed", detail: "Bid accepted or order placed" },
  invoiced: { l: "Invoiced", detail: "Invoice received, not fully paid" },
  paid: { l: "Paid", detail: "Settled" },
  void: { l: "Void", detail: "Excluded from totals" },
};
export const COST_STATUSES = Object.keys(COST_STATUS) as CostStatus[];

export const LEDGER_KIND: Record<LedgerKind, { l: string; dir: LedgerDirection[] }> = {
  deposit: { l: "Deposit", dir: ["in"] },
  progress: { l: "Progress payment", dir: ["in"] },
  final: { l: "Final payment", dir: ["in"] },
  change_order: { l: "Change order", dir: ["in"] },
  fee: { l: "Fee from contractor", dir: ["in"] },
  payout: { l: "Contractor payment", dir: ["out"] },
  expense: { l: "Expense", dir: ["out"] },
  refund: { l: "Refund to customer", dir: ["out"] },
};
export const IN_KINDS: LedgerKind[] = ["deposit", "progress", "final", "change_order", "fee"];
export const OUT_KINDS: LedgerKind[] = ["payout", "expense", "refund"];

export const METHODS = ["check", "ach", "wire", "card", "cash", "financing", "other"] as const;
export const METHOD_LABEL: Record<(typeof METHODS)[number], string> = {
  check: "Check",
  ach: "ACH",
  wire: "Wire",
  card: "Card",
  cash: "Cash",
  financing: "Financing",
  other: "Other",
};

export const TRADES = [
  "general", "plumbing", "electrical", "tile", "flooring", "cabinetry", "carpentry", "drywall", "painting", "glass", "hvac", "demolition", "roofing",
  "smart_home", "low_voltage", "security", "solar_battery", "lighting", "networking", "other",
] as const;
export type Trade = (typeof TRADES)[number];
export const TRADE_LABEL: Record<Trade, string> = {
  general: "General contractor",
  plumbing: "Plumbing",
  electrical: "Electrical",
  tile: "Tile",
  flooring: "Flooring",
  cabinetry: "Cabinet installation",
  carpentry: "Carpentry",
  drywall: "Drywall",
  painting: "Painting",
  glass: "Glass & shower doors",
  hvac: "HVAC",
  demolition: "Demolition",
  roofing: "Roofing",
  smart_home: "Smart home installation",
  low_voltage: "Low-voltage systems",
  security: "Security systems",
  solar_battery: "Solar & battery",
  lighting: "Lighting",
  networking: "Networking & connectivity",
  other: "Other",
};
/** Trades whose work is regulated and must be performed by appropriately licensed professionals. */
export const LICENSED_TRADES: Trade[] = ["electrical", "plumbing", "hvac", "solar_battery", "roofing"];

export interface ProjectFinancials {
  project_id: string;
  delivery_model: DeliveryModel;
  prime_contractor_id: string | null;
  contract_price_cents: number | null;
  contract_signed_on: string | null;
  notes: string | null;
  updated_at: string;
  fee_pct: number | null;
  fee_cents: number | null;
  contractor_price_cents: number | null;
}

export interface CostLine {
  id: string;
  category: CostCategory;
  description: string;
  contractor_id: string | null;
  vendor_name: string | null;
  budget_cents: number;
  committed_cents: number | null;
  status: CostStatus;
  invoice_number: string | null;
  invoice_due_on: string | null;
  notes: string | null;
  created_at: string;
}

export interface LedgerEntry {
  id: string;
  direction: LedgerDirection;
  kind: LedgerKind;
  amount_cents: number;
  status: LedgerStatus;
  due_on: string | null;
  completed_on: string | null;
  cost_id: string | null;
  contractor_id: string | null;
  method: string | null;
  reference: string | null;
  notes: string | null;
  created_at: string;
}

/** A row of the `project_profitability` view. */
export interface Profitability {
  project_id: string;
  name: string;
  status: string;
  room_type: string;
  delivery_model: DeliveryModel;
  prime_contractor_id: string | null;
  contract_price_cents: number | null;
  contract_signed_on: string | null;
  fee_pct: number | null;
  fee_cents: number | null;
  contractor_price_cents: number | null;
  /** Model Corp.'s revenue: the contract price, or the fee when the partner contractor holds the contract. */
  revenue_cents: number | null;
  projected_cost_cents: number;
  committed_cost_cents: number;
  cost_lines: number;
  received_cents: number;
  refunded_cents: number;
  paid_out_cents: number;
  scheduled_in_cents: number;
  scheduled_out_cents: number;
  gross_profit_cents: number | null;
  gross_margin: number | null;
  customer_balance_cents: number | null;
  owed_to_vendors_cents: number;
}

export interface ContractorRow {
  id: string;
  business_name: string;
  contact_name: string | null;
  email: string | null;
  phone: string | null;
  trades: Trade[];
  is_general_contractor: boolean;
  status: "pending" | "verified" | "rejected" | "suspended";
  notes: string | null;
  profile_id: string | null;
  created_at: string;
  license_number: string | null;
  license_state: string | null;
  insurance_carrier: string | null;
  insurance_expires_on: string | null;
  address: string | null;
}

/* ─── money ─── */

/** PostgREST returns bigint/numeric as number or string depending on size; normalize. */
export const n = (v: unknown): number => (v == null || v === "" ? 0 : Number(v));
export const nOrNull = (v: unknown): number | null => (v == null || v === "" ? null : Number(v));

export function normalizeProfitability(r: Record<string, unknown>): Profitability {
  return {
    ...(r as unknown as Profitability),
    contract_price_cents: nOrNull(r.contract_price_cents),
    fee_pct: nOrNull(r.fee_pct),
    fee_cents: nOrNull(r.fee_cents),
    contractor_price_cents: nOrNull(r.contractor_price_cents),
    revenue_cents: nOrNull(r.revenue_cents),
    projected_cost_cents: n(r.projected_cost_cents),
    committed_cost_cents: n(r.committed_cost_cents),
    cost_lines: n(r.cost_lines),
    received_cents: n(r.received_cents),
    refunded_cents: n(r.refunded_cents),
    paid_out_cents: n(r.paid_out_cents),
    scheduled_in_cents: n(r.scheduled_in_cents),
    scheduled_out_cents: n(r.scheduled_out_cents),
    gross_profit_cents: nOrNull(r.gross_profit_cents),
    gross_margin: nOrNull(r.gross_margin),
    customer_balance_cents: nOrNull(r.customer_balance_cents),
    owed_to_vendors_cents: n(r.owed_to_vendors_cents),
  };
}

export function money(cents: number | null | undefined, opts: { cents?: boolean } = {}) {
  if (cents == null) return "—";
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  });
}

export const pct = (v: number | null | undefined) => (v == null ? "—" : `${(v * 100).toFixed(1)}%`);

/** "12,500.50" or "$12,500" → 1250050 cents. Returns null for blank, NaN for invalid. */
export function parseDollars(input: unknown): number | null {
  if (input == null) return null;
  const s = String(input).replace(/[$,\s]/g, "");
  if (s === "") return null;
  if (!/^\d+(\.\d{0,2})?$/.test(s)) return NaN;
  return Math.round(Number(s) * 100);
}

export const centsToInput = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(c % 100 ? 2 : 0));
