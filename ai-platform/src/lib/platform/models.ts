import "server-only";
import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogle } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { aiModels } from "@/config/models";
import type { PlanId } from "@/config/plans";
import type { LanguageModel, LanguageModelUsage, ToolSet } from "ai";

export type Provider = "anthropic" | "openai" | "google";
/** main: the chat. worker: specialists. quick: titles and other small jobs. */
export type Job = "main" | "worker" | "quick";

/** US dollars per million tokens. */
type Price = { input: number; cached: number; output: number; /** Prompts above this many tokens cost `times` as much. */ long?: { above: number; times: number } };
export type Choice = { provider: Provider; id: string; price: Price; model: LanguageModel };

/** Anthropic list prices, December 2026. Check them when you change a model. */
const claude: Record<string, Price> = {
  "claude-fable-5-2": { input: 8, cached: 0.2, output: 40 },
  "claude-opus-5-6": { input: 4, cached: 0.2, output: 20 },
  "claude-sonnet-5-6": { input: 2, cached: 0.1, output: 10 },
  "claude-haiku-5-5": { input: 0.1, cached: 0.01, output: 0.5, long: { above: 100_000, times: 5 } },
};
export const SEARCH_COST = 0.01; // dollars per web search

const base = (name: string) => process.env[name] || undefined;

/** Reads "input,cached,output" prices. A model without a price is never used: we couldn't meter it. */
const price = (v?: string): Price | null => {
  const [input, cached, output] = (v ?? "").split(",").map(Number);
  return [input, cached, output].every((n) => Number.isFinite(n) && n >= 0) && output > 0 ? { input, cached, output } : null;
};

function anthropic(job: Job, pick?: string): Choice | null {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) return null;
  const id = pick ?? { main: process.env.ANTHROPIC_MODEL || "claude-opus-5-6", worker: "claude-sonnet-5-6", quick: "claude-haiku-5-5" }[job];
  if (!claude[id]) throw new Error(`Add a price for ${id} in models.ts`);
  return { provider: "anthropic", id, price: claude[id], model: createAnthropic({ apiKey, baseURL: base("ANTHROPIC_BASE_URL") })(id) };
}
function openai(): Choice | null {
  const p = price(process.env.OPENAI_PRICE);
  const { OPENAI_API_KEY: apiKey, OPENAI_MODEL: id } = process.env;
  return apiKey && id && p ? { provider: "openai", id, price: p, model: createOpenAI({ apiKey, baseURL: base("OPENAI_BASE_URL") })(id) } : null;
}
function google(): Choice | null {
  const p = price(process.env.GOOGLE_AI_PRICE);
  const { GOOGLE_AI_API_KEY: apiKey, GOOGLE_AI_MODEL: id } = process.env;
  return apiKey && id && p ? { provider: "google", id, price: p, model: createGoogle({ apiKey, baseURL: base("GOOGLE_AI_BASE_URL") })(id) } : null;
}
const make: Record<Provider, (job: Job) => Choice | null> = { anthropic, openai, google };

/** Every usable model for a job, best first. Later entries take over when an earlier one is down. `pick` is the customer's own choice. */
export function modelsFor(job: Job, pick?: string): Choice[] {
  const order = (process.env.AI_PROVIDER_ORDER || "anthropic,openai,google").split(",").map((s) => s.trim()) as Provider[];
  if (pick && pick in make) order.unshift(pick as Provider);
  const all = [...new Set(order)].map((p) => make[p]?.(job));
  if (pick && aiModels.some((m) => m.id === pick)) all.unshift(anthropic(job, pick));
  const ids = new Set<string>();
  return all.filter((c): c is Choice => Boolean(c) && !ids.has(c!.id) && Boolean(ids.add(c!.id)));
}

/** What a customer can choose from right now. Other companies' models appear once their keys are set. */
export function modelOptions(plan: string) {
  return [
    ...(anthropic("main") ? aiModels.map((m) => ({ id: m.id, name: m.name, locked: Boolean(m.plans && !m.plans.includes(plan as PlanId)) })) : []),
    ...[openai(), google()].flatMap((c) => (c ? [{ id: c.provider as string, name: `${providerNames[c.provider]} ${c.id}`, locked: false }] : [])),
  ];
}

export const providerNames: Record<Provider, string> = { anthropic: "Claude", openai: "OpenAI", google: "Gemini" };

/** Draws pictures. Claude can't, so this uses OpenAI's image model and is off until it's set up. */
export function imageModel() {
  const { OPENAI_API_KEY: apiKey, IMAGE_MODEL: id } = process.env;
  const dollars = Number(process.env.IMAGE_PRICE);
  return apiKey && id && dollars > 0 ? { id, dollars, model: createOpenAI({ apiKey, baseURL: base("OPENAI_BASE_URL") }).image(id) } : null;
}

/**
 * Each provider brings its own web search. Gemini's can't be combined with our tools, so it goes without.
 * Claude can also open pages, but only at addresses already in the conversation, so a page can't trick it into sending data out.
 */
export function searchTool(c: Choice, maxUses = 5): ToolSet {
  if (c.provider === "anthropic") {
    const { webSearch_20260318, webFetch_20260318 } = createAnthropic({ apiKey: "unused" }).tools;
    return { web_search: webSearch_20260318({ maxUses }), web_fetch: webFetch_20260318({ maxUses, maxContentTokens: 20_000 }) } as ToolSet;
  }
  if (c.provider === "openai") return { web_search: createOpenAI({ apiKey: "unused" }).tools.webSearch({}) } as ToolSet;
  return {};
}

export function options(c: Choice, effort: "low" | "medium" | "high") {
  // "fallbacks" lets Anthropic retry a wrongly blocked request on another Claude model.
  if (c.provider === "anthropic") return { anthropic: { effort, cacheControl: { type: "ephemeral" as const }, ...(c.id.includes("haiku") ? {} : { fallbacks: "default" as const }) } };
  return undefined;
}

export function costMicros(p: Price, u: LanguageModelUsage, searches = 0) {
  const total = u.inputTokens ?? 0;
  const read = u.inputTokenDetails?.cacheReadTokens ?? 0;
  const write = u.inputTokenDetails?.cacheWriteTokens ?? 0;
  const times = p.long && total > p.long.above ? p.long.times : 1;
  // Dollars per million tokens is the same number as micros per token.
  return Math.ceil(((total - read - write) * p.input + read * p.cached + write * p.input * 1.25 + (u.outputTokens ?? 0) * p.output) * times + searches * SEARCH_COST * 1e6);
}
