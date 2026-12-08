// Proposal content: what the customer sees and signs. Stored as proposals.content.
// Prices are customer prices (cost basis × markup), in whole cents. The cost
// basis and markup stay on the row (staff-only), never in this content.

export interface ProposalItem {
  label: string;
  note?: string;
  amount_cents: number;
}
export interface ProposalSection {
  title: string;
  items: ProposalItem[];
}
export interface PaymentMilestone {
  label: string;
  pct: number;
}
export interface ProposalContent {
  intro: string;
  sections: ProposalSection[];
  show_line_prices: boolean;
  scope: string;
  exclusions: string;
  assumptions: string;
  payments: PaymentMilestone[];
  terms: string;
  performed_by: string;
}

export const PROPOSAL_STATUS: Record<string, { l: string; tone: "muted" | "live" | "good" | "bad" }> = {
  draft: { l: "Draft", tone: "muted" },
  sent: { l: "Sent", tone: "live" },
  viewed: { l: "Viewed", tone: "live" },
  approved: { l: "Signed", tone: "good" },
  declined: { l: "Declined", tone: "bad" },
  revised: { l: "Replaced", tone: "muted" },
};

export const DEFAULT_PAYMENTS: PaymentMilestone[] = [
  { label: "Deposit at signing", pct: 10 },
  { label: "Start of construction", pct: 40 },
  { label: "Rough-in inspection passed", pct: 40 },
  { label: "Substantial completion", pct: 10 },
];

export const DEFAULT_EXCLUSIONS = [
  "Repair of concealed conditions found after demolition (rot, mold, structural, out-of-code wiring or plumbing). These are priced as a written change order before work continues.",
  "Moving walls, windows, doors or main drain or vent lines unless listed in the scope.",
  "Permit and inspection fees, unless listed as a line item.",
  "Furniture, décor and anything shown in the 3D model only for scale.",
].join("\n");

export const DEFAULT_ASSUMPTIONS = [
  "Prices are based on the measurements and selections in the approved 3D design.",
  "Final pricing is confirmed after a site verification visit by the licensed contractor.",
  "Selections changed after signing may change price and schedule, and are handled by written change order.",
  "Clear access to the work area and a place to stage materials during working hours.",
].join("\n");

export const DEFAULT_TERMS = [
  "This proposal becomes the agreement for the work described once signed by you.",
  "Construction work is performed by a licensed contractor as stated in this proposal. Required permits are pulled by the performing contractor.",
  "Any change to scope, selections or price is made by written change order signed by you before the change is made.",
  "Payments are due on the milestones listed. Work may pause if a milestone payment is more than 10 days late.",
  "You may cancel within three business days of signing for a full refund of any deposit, in addition to any other rights you have under law.",
].join("\n");

export function defaultContent(roomLabel: string, performedBy: string): ProposalContent {
  return {
    intro: `Thank you for the opportunity to design your ${roomLabel.toLowerCase()}. This proposal covers the work shown in the approved 3D design, the price, and how payments work.`,
    sections: [],
    show_line_prices: true,
    scope: "",
    exclusions: DEFAULT_EXCLUSIONS,
    assumptions: DEFAULT_ASSUMPTIONS,
    payments: DEFAULT_PAYMENTS,
    terms: DEFAULT_TERMS,
    performed_by: performedBy,
  };
}

interface EstimateLine {
  category: string;
  label: string;
  basis?: string;
  amount: number;
}

/** Customer-priced sections from a saved estimate's lines (dollars) and a markup %. */
export function sectionsFromEstimate(lines: EstimateLine[], contingency: number, markupPct: number): ProposalSection[] {
  const f = 1 + markupPct / 100;
  const by = new Map<string, ProposalItem[]>();
  for (const l of lines) {
    if (!(l.amount > 0)) continue;
    const list = by.get(l.category) ?? [];
    list.push({ label: l.label, amount_cents: Math.round(l.amount * f) * 100 });
    by.set(l.category, list);
  }
  const titles: Record<string, string> = { Surfaces: "Surfaces and finishes", Fixtures: "Fixtures, cabinetry and appliances", "Labor & trades": "Labor and trades" };
  const out: ProposalSection[] = [...by.entries()].map(([k, items]) => ({ title: titles[k] ?? k, items }));
  if (contingency > 0) out.push({ title: "Allowances", items: [{ label: "Project contingency", note: "Used only for approved changes or concealed conditions. Unused contingency is not billed.", amount_cents: Math.round(contingency * f) * 100 }] });
  return out;
}

/** Scope lines generated from the estimate, as a starting point staff can edit. */
export function scopeFromEstimate(lines: EstimateLine[]): string {
  return lines
    .filter((l) => l.amount > 0)
    .map((l) => (l.basis ? `${l.label} (${l.basis})` : l.label))
    .join("\n");
}

export const totalOf = (c: Pick<ProposalContent, "sections">) => c.sections.reduce((s, sec) => s + sec.items.reduce((a, i) => a + (i.amount_cents || 0), 0), 0);

/** Each milestone's amount; the last absorbs rounding, the same as the database. */
export function paymentAmounts(total: number, payments: PaymentMilestone[]): number[] {
  let sum = 0;
  return payments.map((p, i) => {
    const a = i === payments.length - 1 ? total - sum : Math.round((total * p.pct) / 100);
    sum += a;
    return a;
  });
}

export const usd = (cents: number | null | undefined) =>
  cents == null ? "—" : (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: cents % 100 ? 2 : 0 });

export const lines = (s: string | undefined) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
