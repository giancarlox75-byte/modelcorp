export const MILESTONE_STATUS: Record<string, string> = { upcoming: "Upcoming", in_progress: "In progress", done: "Done", delayed: "Delayed" };
export const WALK_STATUS: Record<string, string> = { open: "Open", fixed: "Fixed, check it", accepted: "Accepted" };
export const WARRANTY_STATUS: Record<string, string> = { submitted: "Submitted", reviewing: "Reviewing", scheduled: "Scheduled", resolved: "Resolved", declined: "Declined" };
export const DOC_VISIBILITY: Record<string, { l: string; hint: string }> = {
  internal: { l: "Internal", hint: "Model Corp. staff only" },
  customer: { l: "Homeowner", hint: "Staff and the homeowner" },
  contractors: { l: "Contractors", hint: "Staff and assigned contractors" },
  everyone: { l: "Everyone on the job", hint: "Homeowner and assigned contractors" },
};
export const DOC_KINDS = ["contract", "permit", "inspection", "drawing", "warranty", "invoice", "receipt", "insurance", "lien_waiver", "photo", "other"] as const;
export const DOC_KIND_LABEL: Record<string, string> = {
  contract: "Contract",
  permit: "Permit",
  inspection: "Inspection",
  drawing: "Drawing",
  warranty: "Warranty",
  invoice: "Invoice",
  receipt: "Receipt",
  insurance: "Insurance",
  lien_waiver: "Lien waiver",
  photo: "Photo",
  other: "Other",
  project_package: "Project package",
  proposal: "Proposal",
};
export const LEDGER_KIND: Record<string, string> = { deposit: "Deposit", progress: "Progress payment", final: "Final payment", change_order: "Change order" };

export type MilestoneRow = { id: string; project_id: string; title: string; description: string | null; status: string; planned_on: string | null; done_on: string | null; visible_to_customer: boolean; sort: number };
export type UpdateRow = { id: string; project_id: string; author_id: string | null; title: string; body: string | null; photo_paths: string[]; visible_to_customer: boolean; created_at: string };
export type DesignVersion = { id: string; name: string; created_at: string; approval_requested_at: string | null };
export type DesignApproval = { id: string; version_id: string; decision: "approved" | "changes_requested"; signer_name: string; note: string | null; decided_at: string };
export type WalkItem = { id: string; title: string; detail: string | null; status: string; photo_paths: string[]; staff_note: string | null; fixed_at: string | null; accepted_at: string | null; created_at: string };
export type Signoff = { signer_name: string; note: string | null; signed_at: string } | null;
export type WarrantyRow = { id: string; title: string; description: string; photo_paths: string[]; status: string; scheduled_on: string | null; staff_note: string | null; created_at: string };
export type DocRow = { id: string; kind: string; title: string | null; storage_path: string; visibility: string; size_bytes: number | null; created_at: string };
export type CustomerPayments = {
  partner: boolean;
  contractor: string | null;
  contract_cents: number | null;
  changes_cents: number;
  payments: { id: string; kind: string; amount_cents: number; status: string; due_on: string | null; completed_on: string | null; method: string | null; label: string }[];
};

export const MILESTONE_COLUMNS = "id, project_id, title, description, status, planned_on, done_on, visible_to_customer, sort";
export const UPDATE_COLUMNS = "id, project_id, author_id, title, body, photo_paths, visible_to_customer, created_at";
export const WALK_COLUMNS = "id, title, detail, status, photo_paths, staff_note, fixed_at, accepted_at, created_at";
export const WARRANTY_COLUMNS = "id, title, description, photo_paths, status, scheduled_on, staff_note, created_at";
export const DOC_COLUMNS = "id, kind, title, storage_path, visibility, size_bytes, created_at";

/** Default milestones staff can add in one click; dates are filled in per job. */
export const STANDARD_MILESTONES = ["Design approved", "Contract signed", "Permits", "Materials ordered", "Demolition", "Rough-in and inspection", "Finishes", "Final walkthrough", "Project complete"];

export const fileName = (p: string) => p.split("/").pop()?.replace(/^\d+-[a-z0-9]+-/, "") ?? p;
export const longDate = (d: string | null) => (d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");
export const dateTime = (d: string) => new Date(d).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
