/** Lead pipeline, in order. `consult_done` is kept for older records. */
export const LEAD_STATUSES = ["new", "contacted", "consult_scheduled", "consult_done", "design_in_progress", "proposal_sent", "negotiation", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_STATUS_LABEL: Record<string, string> = {
  new: "New lead",
  contacted: "Contacted",
  consult_scheduled: "Consultation scheduled",
  consult_done: "Consultation done",
  design_in_progress: "Design in progress",
  proposal_sent: "Estimate sent",
  negotiation: "Negotiation",
  won: "Contract signed",
  lost: "Lost",
};
/** Statuses shown as pipeline stages (lost is separate). */
export const LEAD_PIPELINE = LEAD_STATUSES.filter((s) => s !== "lost" && s !== "consult_done");

export const CRM_KIND: Record<string, string> = { call: "Call", email: "Email", text: "Text", meeting: "Meeting", site_visit: "Site visit", inquiry: "Inquiry", note: "Note" };
