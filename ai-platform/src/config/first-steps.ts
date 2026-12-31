import type { Trade } from "./trades";

/** What gets a new business going. Each one is ticked from the account's own records (first_steps in the database). */
export const steps = {
  details: ["Add your business details", "Your address, phone and tax number, printed on every quote and invoice.", "/app/settings#business"],
  customer: ["Add your first customer", "Type one in, or attach a spreadsheet in the chat.", "/app/customers"],
  quote: ["Finish your first quote or invoice", "Say what the job is, and check it before it goes out.", `/app?ask=${encodeURIComponent("Write a quote for this job: ")}`],
  booking: ["Let people book a time", "Set your hours and share the link.", "/app/bookings"],
  assistant: ["Set up your website assistant", "Try it on any plan. It answers visitors on Pro and Business.", "/app/assistant#setup"],
  report: ["Get a morning report", "What's new and what to do first. It uses no credits.", "/app/today/report"],
  product: ["Add your first product", "See what one sale really leaves you.", "/app/products"],
  connect: ["Connect an app you use", "You choose what it allows.", "/app/connections"],
} as const satisfies Record<string, readonly [string, string, string]>;
export type Step = keyof typeof steps;

const service: Step[] = ["details", "customer", "quote", "booking", "assistant", "report"];
const shop: Step[] = ["product", "connect", "details", "report"];
export const stepsFor = (t: Trade | undefined) => (t && !t.services.length ? shop : service);
