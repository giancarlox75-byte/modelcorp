/**
 * Dashboard view models. Loaders (queries.ts) build these from Supabase rows;
 * components render them. Nothing here is sample data: every field maps to a
 * column or a count in the database.
 */

export type JobState = "none" | "queued" | "running" | "succeeded" | "failed";

export interface MeasurementSummary {
  label: string;
  value_m: number;
  source: "verified" | "manual" | "ai_estimate";
}

export interface ProjectSummary {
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
  coverUrl: string | null;
  photoCount: number;
  inspirationCount: number;
  analysis: JobState;
  redesignCount: number;
  versionCount: number;
  estimate: { total_cents: number; status: string } | null;
  /** Best value per label (verified > manual > AI estimate). */
  measurements: MeasurementSummary[];
}

export type ActivityKind = "project" | "photo" | "analysis" | "redesign" | "measurement" | "design" | "estimate";

export interface ActivityItem {
  id: string;
  at: string;
  kind: ActivityKind;
  projectId: string;
  projectName: string;
  text: string;
  failed?: boolean;
}

export interface CustomerDashboardData {
  firstName: string | null;
  projects: ProjectSummary[];
  activity: ActivityItem[];
  account: { hasName: boolean; hasPhone: boolean };
  aiThisMonth: { analyses: number; redesigns: number };
  ai: { analysis: boolean; redesign: boolean };
  /** Decisions waiting on the homeowner. */
  attention: { label: string; href: string }[];
  upcoming: { projectId: string; projectName: string; title: string; planned_on: string | null; status: string }[];
  updates: { projectId: string; projectName: string; title: string; created_at: string }[];
}

export interface LeadRow {
  id: string;
  full_name: string;
  city: string | null;
  region: string | null;
  source: string | null;
  status: string;
  created_at: string;
}

export interface AppointmentRow {
  id: string;
  kind: string;
  starts_at: string;
  ends_at: string | null;
  location: string | null;
  leadName: string | null;
  projectName: string | null;
}

export interface ProposalRow {
  projectId: string;
  id: string;
  status: string;
  revision: number;
  projectName: string | null;
  sent_at: string | null;
  signed_at: string | null;
  created_at: string;
}

export interface StaffDashboardData {
  firstName: string | null;
  role: string;
  leadsByStatus: Record<string, number>;
  newLeads7d: number;
  newLeadsPrev7d: number;
  recentLeads: LeadRow[];
  upcoming: AppointmentRow[];
  proposals: ProposalRow[];
  projectsByStatus: Record<string, number>;
  projectsByChannel: { marketplace: number; company_managed: number };
  wonThisMonth: number;
  contractorsPending: number;
  /** Owner/admin only (null for consultants): totals from project_profitability. */
  finance: FinanceSummary | null;
  /** Attention-required list, operating counts, money in motion and recent activity. */
  ops: import("./attention").OpsSummary;
}

export interface FinanceSummary {
  /** Projects with a contract price, excluding cancelled. */
  contracted: number;
  revenueCents: number;
  projectedCostCents: number;
  grossProfitCents: number;
  /** Weighted: total profit ÷ total revenue. */
  margin: number | null;
  receivedCents: number;
  customerBalanceCents: number;
  paidOutCents: number;
  owedToVendorsCents: number;
  /** Highest-revenue active projects with their margin. */
  projects: { id: string; name: string; status: string; priceCents: number; profitCents: number; margin: number | null; balanceCents: number }[];
}

export interface ContractorDashboardData {
  firstName: string | null;
  business: { name: string; status: string; verified_at: string | null; specialties: string[] } | null;
  credentials: { id: string; kind: string; expires_on: string | null; reviewed: boolean }[];
  invitations: { id: string; status: string; projectName: string | null; created_at: string }[];
  quotes: { id: string; status: string; total_cents: number | null; projectName: string | null; created_at: string }[];
  jobs: { projectId: string; name: string; address: string | null; status: string; openTasks: number; overdueTasks: number; todayReport: boolean }[];
  tasks: { id: string; projectId: string; title: string; status: string; due_on: string | null }[];
  changeOrders: { id: string; projectId: string; number: number; title: string; status: string; customer_status: string }[];
  invoices: { id: string; projectId: string; amount_cents: number; status: string; created_at: string }[];
  activity: { id: string; title: string; href: string | null; created_at: string; read: boolean }[];
}
