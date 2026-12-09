// Proposal content: what the customer sees and signs. Stored as proposals.content.
// Prices are customer prices (cost basis × markup), in whole cents. The cost
// basis and markup stay on the row (staff-only), never in this content.

export const ITEM_KINDS = {
  equipment: "Equipment",
  material: "Materials",
  labor: "Labor",
  installation: "Installation",
  subcontractor: "Subcontractor",
  delivery: "Delivery",
  permit: "Permits",
  fee: "Fees & expenses",
  other: "Other",
} as const;
export type ItemKind = keyof typeof ITEM_KINDS;

export interface ProposalItem {
  label: string;
  note?: string;
  amount_cents: number;
  /** What the line is, for itemized estimates (optional; older proposals have none). */
  kind?: ItemKind;
  /** Quantity and unit price; when both are set, amount_cents = qty × unit_cents. */
  qty?: number;
  unit_cents?: number;
  /** Optional upgrade: shown with its price but not included in the total. */
  optional?: boolean;
}
export interface ProposalSection {
  title: string;
  items: ProposalItem[];
  /** Sales tax applies to this section (materials, usually). */
  taxable?: boolean;
}
export interface PaymentMilestone {
  label: string;
  pct: number;
}
/** The contractor who holds the agreement, as printed (snapshotted when the proposal is sent). */
export interface ContractorParty {
  name: string;
  license_number?: string | null;
  license_state?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  insurance_carrier?: string | null;
}

export interface ProposalContent {
  intro: string;
  contractor?: ContractorParty | null;
  sections: ProposalSection[];
  show_line_prices: boolean;
  scope: string;
  exclusions: string;
  assumptions: string;
  payments: PaymentMilestone[];
  terms: string;
  performed_by: string;
  /** A discount off the subtotal, in cents, with the reason printed. */
  discount_cents?: number;
  discount_label?: string;
  /** Sales tax rate (%) applied to taxable sections. Enter the rate the contractor actually collects. */
  tax_pct?: number;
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

type Priced = Pick<ProposalContent, "sections" | "discount_cents" | "tax_pct">;

/** Subtotal, discount, tax (on taxable sections, after their share of the discount) and total, in cents. */
export function breakdown(c: Priced) {
  const sum = (sec: ProposalSection) => sec.items.reduce((a, i) => a + (i.optional ? 0 : i.amount_cents || 0), 0);
  const optional = c.sections.reduce((s, sec) => s + sec.items.reduce((a, i) => a + (i.optional ? i.amount_cents || 0 : 0), 0), 0);
  const subtotal = c.sections.reduce((s, sec) => s + sum(sec), 0);
  const discount = Math.min(Math.max(Math.round(c.discount_cents ?? 0), 0), subtotal);
  const taxableRaw = c.sections.filter((s) => s.taxable).reduce((s, sec) => s + sum(sec), 0);
  const taxable = subtotal > 0 ? Math.round(taxableRaw * (1 - discount / subtotal)) : 0;
  const rate = Math.min(Math.max(c.tax_pct ?? 0, 0), 25);
  const tax = Math.round((taxable * rate) / 100);
  return { subtotal, discount, taxable, rate, tax, total: subtotal - discount + tax, optional };
}

export const totalOf = (c: Priced) => breakdown(c).total;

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

/* ───────── Partner contractor holds the contract ───────── */

/** End a sentence after a name without doubling a period ("Acme Co." → "Acme Co."). */
export const endSentence = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`);

export function partnerTerms(c: string, company: string) {
  return [
    `This agreement is between you and ${c}, the licensed contractor who performs the work, pulls the required permits and carries the insurance.`,
    `${company} prepared the design and this proposal and coordinates the project with you and ${endSentence(c)} ${company} is paid by ${c} out of the price shown; it is not added to your total.`,
    `Payments are made to ${c} on the milestones listed. Work may pause if a milestone payment is more than 10 days late.`,
    "Any change to scope, selections or price is made by written change order signed by you before the change is made.",
    "You may cancel within three business days of signing for a full refund of any deposit, in addition to any other rights you have under law.",
  ].join("\n");
}

export function partnerPerformedBy(c: string, company: string) {
  return `${c} holds the construction contract, performs the work, pulls permits and carries liability insurance. ${company} manages design, selections, scheduling and communication.`;
}

/**
 * Customer price from a contractor's quote and Model Corp.'s fee (a share of
 * the customer price), so the contractor nets exactly their quoted amount.
 * Each line is grossed up and rounded to whole dollars.
 */
export function sectionsFromQuote(items: { description: string; trade?: string; amount_cents: number }[], feePct: number, tradeLabel: (t: string) => string): ProposalSection[] {
  const f = 1 / (1 - Math.min(Math.max(feePct, 0), 90) / 100);
  const by = new Map<string, ProposalItem[]>();
  for (const it of items) {
    const k = tradeLabel(it.trade ?? "general");
    const list = by.get(k) ?? [];
    list.push({ label: it.description, amount_cents: Math.round((it.amount_cents * f) / 100) * 100 });
    by.set(k, list);
  }
  return [...by.entries()].map(([title, items]) => ({ title, items }));
}

/** Included (non-optional) total of a section. */
export const sectionTotal = (sec: ProposalSection) => sec.items.reduce((a, i) => a + (i.optional ? 0 : i.amount_cents || 0), 0);

/** A proposal section started from a SmartLiving package: lines to price, upgrades as optional. */
export function sectionFromPackage(p: { name: string; inclusions: string[]; optional_upgrades: string[] }): ProposalSection {
  return {
    title: p.name,
    taxable: false,
    items: [
      ...p.inclusions.map((l) => ({ label: l, amount_cents: 0, kind: "equipment" as ItemKind })),
      { label: "Installation, programming and homeowner walkthrough", amount_cents: 0, kind: "installation" as ItemKind },
      ...p.optional_upgrades.map((l) => ({ label: l, amount_cents: 0, kind: "equipment" as ItemKind, optional: true })),
    ],
  };
}
