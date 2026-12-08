export interface QuoteItem {
  description: string;
  trade?: string;
  amount_cents: number;
}

export interface QuoteInput {
  items: QuoteItem[];
  notes: string;
  exclusions: string;
  measurements_verified: boolean;
  valid_until: string | null;
  start_available_on: string | null;
  duration_days: number | null;
}

export const ASSIGNMENT_STATUS: Record<string, string> = {
  invited: "Invited to bid",
  accepted: "Bidding",
  declined: "Declined",
  active: "Awarded",
  completed: "Completed",
};

export const QUOTE_STATUS: Record<string, string> = {
  draft: "Draft",
  submitted: "Submitted",
  accepted: "Awarded",
  declined: "Not selected",
  withdrawn: "Withdrawn",
};

/**
 * A starting scope for a bid request from the saved estimate: what's being
 * built and how much of it, with Model Corp.'s planning rates and prices removed.
 */
export function bidScopeFromEstimate(lines: { label: string; basis?: string; amount: number }[]): string {
  return lines
    .filter((l) => l.amount > 0 && !/contingency/i.test(l.label))
    .map((l) => {
      // Keep quantities only (sq ft, lf, counts); drop rates, prices and allowance wording.
      const qty = ((l.basis ?? "").split("@")[0].match(/\d[\d.,]*\s*(?:sq ft|lf|tiles|boxes|items|wet fixtures|lighting points|connections)(?:\s*\+\s*10%)?/g) ?? []).join(" · ");
      return qty ? `${l.label} (${qty})` : l.label;
    })
    .join("\n");
}
