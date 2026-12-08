export const EVENT_KINDS = ["consultation", "site_verify", "property_inspection", "contractor_visit", "construction_start", "install", "delivery", "milestone", "inspection", "final_walkthrough", "meeting", "other"] as const;

export const EVENT_KIND_LABEL: Record<string, string> = {
  consultation: "Consultation",
  site_verify: "Site measure",
  property_inspection: "Property inspection",
  contractor_visit: "Contractor visit",
  construction_start: "Construction start",
  install: "Install",
  delivery: "Material delivery",
  milestone: "Milestone",
  inspection: "Permit inspection",
  final_walkthrough: "Final walkthrough",
  meeting: "Meeting",
  other: "Other",
};

export type CalEvent = {
  id: string;
  kind: string;
  title: string | null;
  status: string;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  location: string | null;
  notes: string | null;
  project_id: string | null;
  project_name: string | null;
  lead_name: string | null;
  assigned_to: string | null;
  contractor_id: string | null;
  visible_to_customer: boolean;
};
export type CalMilestone = { id: string; title: string; planned_on: string; status: string; project_id: string; project_name: string | null };
export type CalOff = { id: string; contractor_id: string; name: string | null; starts_on: string; ends_on: string; note: string | null };
