/**
 * The single source of truth for pricing. Every price, limit, saving and
 * feature line on the site is read from here.
 */
import { accountsOpen } from "./site";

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
  limits: { credits: number; projects: number | null; seats: number; connections: number | null; sites: number; domains: number; storageMb: number };
  includes: string[];
};

export const PRICING_NOTE = `Prices in US dollars, before tax.${accountsOpen ? "" : " Accounts aren't open yet, so nobody can be charged today, and prices may still change."}`;

export const plans: Plan[] = [
  {
    id: "starter",
    name: "Starter",
    audience: "For trying it on something real.",
    price: { monthly: 0, annual: 0 },
    cta: "Start free",
    limits: { credits: 100, projects: 3, seats: 1, connections: 1, sites: 1, domains: 0, storageMb: 50 },
    includes: ["The whole chat, with specialists", "Claude Opus, Sonnet and Haiku", "Web research with sources", "Customers, quotes, invoices and online booking", "One live website", "Approvals and activity log"],
  },
  {
    id: "pro",
    name: "Pro",
    audience: "For individuals and entrepreneurs.",
    price: { monthly: 29, annual: 290 },
    cta: "Choose Pro",
    badge: "Recommended",
    featured: true,
    limits: { credits: 1500, projects: null, seats: 1, connections: null, sites: 10, domains: 3, storageMb: 2000 },
    includes: [
      "Everything in Starter",
      "15 times the credits",
      "Claude Fable, for the hardest problems",
      "As many projects as you like",
      "As many connected apps as you like",
      "Ten live websites, three on your own domains",
      "Websites without our name on them",
      "An assistant on your website that brings leads and bookings",
      "Late invoice reminders and review requests, sent by themselves",
      "Room for long research and daily routines",
    ],
  },
  {
    id: "business",
    name: "Business",
    audience: "For businesses and teams.",
    price: { monthly: 99, annual: 990 },
    cta: "Choose Business",
    limits: { credits: 5000, projects: null, seats: 5, connections: null, sites: 50, domains: 10, storageMb: 10_000 },
    includes: [
      "Everything in Pro",
      "50 times Starter's credits",
      "Five people in one workspace",
      "Shared customers, projects, documents and memory",
      "Owner controls for apps, billing and people",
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
  { label: "Live websites", value: (p) => String(p.limits.sites) },
  { label: "Your own domains", hint: "For your websites, such as www.your-business.com. You buy the domain elsewhere.", value: (p) => String(p.limits.domains) },
  { label: "File space", value: (p) => (p.limits.storageMb < 1000 ? `${p.limits.storageMb} MB` : `${p.limits.storageMb / 1000} GB`) },
];

/** Feature comparison for /pricing. Order of values: starter, pro, business. */
export const comparison: { group: string; rows: [string, boolean | string, boolean | string, boolean | string][] }[] = [
  {
    group: "Doing the work",
    rows: [
      ["AI chat with plans and specialists", true, true, true],
      ["Claude Opus, Sonnet and Haiku", true, true, true],
      ["Claude Fable, the most capable", false, true, true],
      ["Web research with sources", true, true, true],
      ["Documents, presentations, small apps and one-page websites", true, true, true],
      ["PDF, photo, Word, Excel and CSV files", true, true, true],
      ["Customers, tasks, quotes, invoices and money", true, true, true],
      ["Ready-made setups by trade", true, true, true],
      ["Repeat invoices", "Drafts", "Sent by themselves", "Sent by themselves"],
      ["Reminders for late invoices, and review requests", false, true, true],
      ["Card payments on invoices, through your own Stripe account", true, true, true],
      ["Online booking page", true, true, true],
      ["Assistant for your website", "Try it yourself", true, true],
      ["Websites without a ModelCorp line at the bottom", false, true, true],
      ["Approved actions in your apps", true, true, true],
      ["Routines", true, true, true],
    ],
  },
  {
    group: "Room to work",
    rows: limitRows.map((r) => [r.label, ...plans.map(r.value)] as [string, string, string, string]),
  },
  {
    group: "Control",
    rows: [
      ["Read only or ask first, for each app", true, true, true],
      ["Activity log, stop and pause", true, true, true],
      ["Export and delete your data", true, true, true],
      ["Shared workspace with owner controls", false, false, true],
    ],
  },
];

const credits = (id: PlanId) => getPlan(id)!.limits.credits.toLocaleString("en-US");
export const pricingFaq: { q: string; a: string }[] = [
  { q: "Do I need a card to start?", a: "No. Starter is free and never asks for payment details." },
  {
    q: "What is a credit?",
    a: `Credits pay for the AI's work. One credit covers one US cent of what the AI providers charge. A short question uses a few, and a long research job with several specialists uses many more. Your exact use is always shown in the app. Starter has ${credits("starter")} a month, Pro ${credits("pro")} and Business ${credits("business")}.`,
  },
  {
    q: "What happens when I run out?",
    a: "New work waits until your credits renew or you upgrade. You get an email when most of them are used. There are no automatic extra charges. Unused credits don't carry over.",
  },
  { q: "Do you take a share of card payments?", a: "No. Your customers pay into your own Stripe account, and Stripe charges you its usual fee for each payment. ModelCorp adds nothing." },
  { q: "Can I choose the AI model?", a: "Yes, in any chat. Claude Opus, Sonnet and Haiku are on every plan, and Claude Fable is on Pro and Business. Stronger models use more credits. If you don't choose, ModelCorp does." },
  { q: "Do I need my own ChatGPT, Claude or Gemini account?", a: "No. The AI is part of your plan. A personal subscription to one of those services can't be used inside ModelCorp." },
  { q: "How do I change or cancel my plan?", a: "In Settings, by yourself, whenever you like. If you cancel, you keep your plan until the end of the period you paid for, then move to Starter. Your chats and documents stay. A website on your own domain sends its visitors to its ModelCorp address." },
  { q: "How does annual billing work?", a: "You pay once a year, for ten months instead of twelve. The exact saving is shown on each plan before you choose. Credits still renew every month." },
];
