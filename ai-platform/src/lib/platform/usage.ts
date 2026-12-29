import "server-only";
import type { LanguageModelUsage } from "ai";
import { getPlan } from "@/config/plans";
import { db, must, type Account } from "./db";
import { costMicros, type Choice } from "./models";

/** One credit is one US cent of AI cost, so a plan's cost to us can never pass its credits. */
export const MICROS_PER_CREDIT = 10_000;

/** Credits renew on the same day each month as the account was made, for annual plans too. */
export function monthStart(created: string, now = new Date()) {
  const day = new Date(created).getUTCDate();
  const at = (m: number) => {
    const last = new Date(Date.UTC(now.getUTCFullYear(), m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(now.getUTCFullYear(), m, Math.min(day, last)));
  };
  const start = at(now.getUTCMonth());
  return start <= now ? { start, next: at(now.getUTCMonth() + 1) } : { start: at(now.getUTCMonth() - 1), next: start };
}

export async function credits(account: Account) {
  const { start, next } = monthStart(account.created_at);
  const [spent, extra] = (await Promise.all([must(db().rpc("spent_micros", { account: account.id, since: start.toISOString() })), must(db().rpc("extra_credits", { account: account.id }))])).map(Number);
  const limit = getPlan(account.plan)!.limits.credits + extra;
  return { limit, used: Math.min(limit, Math.ceil(spent / MICROS_PER_CREDIT)), leftMicros: Math.max(0, limit * MICROS_PER_CREDIT - spent), renews: next.toISOString() };
}

/** For work that has one price, such as a picture. */
export async function recordFlat(account_id: string, chat_id: string | null, purpose: string, model: string, dollars: number) {
  await must(db().from("usage").insert({ account_id, chat_id, purpose, model, cost_micros: Math.ceil(dollars * 1e6) }).select("id"));
}

export async function record(account_id: string, chat_id: string | null, purpose: string, c: Choice, u: LanguageModelUsage, searches = 0) {
  const cost_micros = costMicros(c.price, u, searches);
  await must(
    db()
      .from("usage")
      .insert({ account_id, chat_id, purpose, model: c.id, input_tokens: u.inputTokens ?? 0, cached_tokens: u.inputTokenDetails?.cacheReadTokens ?? 0, output_tokens: u.outputTokens ?? 0, cost_micros })
      .select("id"),
  );
  return cost_micros;
}
