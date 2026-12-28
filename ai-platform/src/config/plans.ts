/**
 * The single source of truth for pricing. Every price, limit, saving and
 * feature line on the site is read from here.
 */
export type Billing = "monthly" | "annual";
export type PlanId = "starter" | "pro" | "business";

export type Plan = {
  id: PlanId;
  name: string;
  audience: string;
  /** US dollars. `annual` is the total charged once a year. */
  price: { monthly: number; annual: number };
  cta: string;
  /** Change to "Most popular" once there are subscribers to back it up. */
  badge?: string;
  featured?: boolean;
  /** Credits renew monthly. One credit pays for one US cent of AI work (see lib/platform/usage.ts). */
  limits: { credits: number; projects: number | null; seats: number; connections: number | null };
  includes: string[];
};

export const PRICING_NOTE =
  "Proposed launch pricing in US dollars, before tax. Prices and limits may change before paid plans open; nobody can be charged today.";

export const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    audience: "For people exploring ModelCorp.",
    price: { monthly: 0, annual: 0 },
    cta: "Start free",
    limits: { credits: 100, projects: 3, seats: 1, connections: 1 },
    includes: ["Your first Business Assessment", "Basic AI assistant and workspace", "Preview of selected agents"],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "For individuals, creators and entrepreneurs.",
    price: { monthly: 29, annual: 290 },
    cta: "Choose Pro",
    badge: "Recommended",
    featured: true,
    limits: { credits: 1500, projects: null, seats: 1, connections: null },
    includes: [
      "Findings, updated as your business changes",
      "Specialized agents and approved actions",
      "Results for every action you approve",
      "Projects that keep their context",
      "Connections, where supported",
      "Website and content creation, later release",
    ],
  },
  {
    id: "business",
    name: "Business",
    audience: "For growing businesses and teams.",
    price: { monthly: 99, annual: 990 },
    cta: "Choose Business",
    limits: { credits: 5000, projects: null, seats: 5, connections: null },
    includes: [
      "Everything in Pro",
      "Margin and operations checks",
      "Client and pipeline view",
      "Team roles and approvals",
      "Performance over time, explained",
      "Competitor research, later release",
    ],
  },
];

export const getPlan = (id?: string | null) => plans.find((p) => p.id === id);
export const usd = (n: number) => "$" + (Number.isInteger(n) ? n.toLocaleString("en-US") : n.toFixed(2));
export const annualSaving = (p: Plan) => p.price.monthly * 12 - p.price.annual;
/** Annual price expressed per month, e.g. 290 / 12 = 24.17 */
export const perMonth = (p: Plan, b: Billing) => (b === "monthly" ? p.price.monthly : Math.round((p.price.annual / 12) * 100) / 100);

export const limitRows: { label: string; hint?: string; value: (p: Plan) => string }[] = [
  { label: "Credits a month", hint: "Credits pay for AI work. Bigger jobs use more.", value: (p) => p.limits.credits.toLocaleString("en-US") },
  { label: "Projects", value: (p) => (p.limits.projects === null ? "Unlimited" : String(p.limits.projects)) },
  { label: "People", value: (p) => String(p.limits.seats) },
  { label: "Connected apps", value: (p) => (p.limits.connections === null ? "Unlimited" : String(p.limits.connections)) },
];

/** Feature comparison for /pricing. Order of values: starter, pro, business. */
export const comparison: { group: string; rows: [string, boolean | string, boolean | string, boolean | string][] }[] = [
  {
    group: "Finding",
    rows: [
      ["Business Assessment", "Once", "Kept up to date", "Kept up to date"],
      ["Findings with evidence", "From your assessment", true, true],
      ["Margin and operations checks", false, false, true],
      ["Competitor research, later release", false, false, true],
    ],
  },
  {
    group: "Doing",
    rows: [
      ["AI assistant", "Basic", true, true],
      ["Specialized agents", "Preview", true, true],
      ["Actions you approve", false, true, "With team roles"],
      ["Connections, where supported", "One, read-only", true, true],
      ["Website and content creation, later release", false, true, true],
    ],
  },
  {
    group: "Learning",
    rows: [
      ["Results for each action", false, true, true],
      ["Projects that keep their context", false, true, true],
      ["Performance over time", false, false, true],
    ],
  },
];

export const pricingFaq: { q: string; a: string }[] = [
  { q: "Do I need a card to start?", a: "No. Starter is free and never asks for payment details." },
  {
    q: "What happens when I reach my monthly limit?",
    a: "New agent tasks pause until your limit resets or you upgrade. There are no automatic overage charges. If we ever offer extra usage, you will have to switch it on and set a cap yourself.",
  },
  {
    q: "How does annual billing work?",
    a: "You pay once a year and pay for ten months instead of twelve. The exact saving is shown on each plan before you choose.",
  },
  {
    q: "Can I cancel?",
    a: "Yes, at any time. You keep your plan until the end of the period you paid for, then move to Starter. Your projects stay readable.",
  },
  { q: "How do upgrades work?", a: "An upgrade starts immediately, and you pay only the difference for the rest of the billing period." },
  {
    q: "Is everything in each plan available now?",
    a: "Not yet. ModelCorp is in development, and every part of the platform is marked first release, later release or long-term vision. Paid plans open only once there is a product to pay for.",
  },
];
