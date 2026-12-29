/**
 * Conversion events. No names, emails or typed text ever go in here.
 * Events are pushed to `window.dataLayer` (read by Google Tag Manager, if a
 * container is configured and the visitor agreed) and re-emitted as a DOM
 * event named "modelcorp:track" for any other tool.
 */
export type Events = {
  page_view: { path: string };
  model_pick: { model: string };
  /** The message itself is never recorded, only that one was sent. */
  ask_submit: { turn: number };
  /** Used every free message on the home page and was shown the sign-up. */
  try_finished: Record<string, never>;
  cta_click: { cta: string; location: string };
  demo_start: { demo: string };
  demo_approval: { demo: string; approved: boolean };
  demo_complete: { demo: string };
  pricing_view: { path: string };
  billing_select: { billing: "monthly" | "annual" };
  plan_select: { plan: string; billing: "monthly" | "annual" };
  registration_start: { plan: string };
  registration_complete: { plan: string };
  /** Fire this from the checkout success page once billing exists. */
  upgrade_complete: { plan: string; billing: "monthly" | "annual" };
};

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function track<K extends keyof Events>(event: K, props: Events[K]) {
  if (typeof window === "undefined") return;
  (window.dataLayer ??= []).push({ event, ...props });
  window.dispatchEvent(new CustomEvent("modelcorp:track", { detail: { event, ...props } }));
}
