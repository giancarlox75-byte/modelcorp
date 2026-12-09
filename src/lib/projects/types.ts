export interface ProjectRow {
  id: string;
  owner_id: string;
  name: string;
  room_type: "bathroom" | "kitchen" | "living_room" | "bedroom" | "basement";
  status: string;
  channel: "marketplace" | "company_managed";
  budget_min: number | null;
  budget_max: number | null;
  description: string | null;
  property_address: string | null;
  created_at: string;
  updated_at: string;
}

export interface PhotoRow {
  id: string;
  project_id: string;
  kind: "existing" | "inspiration" | "progress" | "completed";
  storage_path: string;
  caption: string | null;
  created_at: string;
}

export interface MeasurementRow {
  id: string;
  label: string;
  value_m: number;
  source: "verified" | "manual" | "ai_estimate";
  confidence: number | null;
}

export const ROOM_LABEL: Record<string, string> = {
  bathroom: "Bathroom",
  kitchen: "Kitchen",
  living_room: "Living room",
  bedroom: "Bedroom",
  basement: "Basement",
  whole_home: "Whole home",
};

export const STATUS_LABEL: Record<string, string> = {
  lead: "Lead",
  draft: "Draft",
  consultation: "Consultation",
  designing: "Design",
  design_approved: "Design approved",
  estimate_requested: "Estimating",
  quoted: "Awaiting approval",
  contracted: "Contracted",
  scheduled: "Scheduled",
  in_progress: "In progress",
  on_hold: "On hold",
  final_inspection: "Final inspection",
  completed: "Completed",
  cancelled: "Cancelled",
};
/** Every project status, in workflow order. */
export const PROJECT_STATUSES = Object.keys(STATUS_LABEL);

export const MEASUREMENT_LABEL: Record<string, string> = {
  room_width: "Width",
  room_depth: "Length",
  ceiling_height: "Ceiling height",
};

export const SOURCE_LABEL: Record<MeasurementRow["source"], string> = {
  verified: "Verified on site",
  manual: "Entered by hand",
  ai_estimate: "AI estimate",
};

export function budgetLabel(min: number | null, max: number | null) {
  const f = (n: number) => "$" + n.toLocaleString("en-US");
  if (min && max) return `${f(min)} – ${f(max)}`;
  if (max) return `Up to ${f(max)}`;
  if (min) return `From ${f(min)}`;
  return "Not set";
}

export const FT = 0.3048;

export function feetInches(m: number) {
  const totalIn = Math.round(m / 0.0254);
  return `${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
}

export const ROLE_LABEL: Record<string, string> = {
  customer: "Homeowner",
  contractor: "Contractor",
  consultant: "Design consultant",
  admin: "Administrator",
  owner: "Owner",
};
