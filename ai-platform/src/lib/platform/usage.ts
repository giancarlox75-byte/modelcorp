import "server-only";
import type { LanguageModelUsage } from "ai";
import { getPlan } from "@/config/plans";
import { db, must, type Account } from "./db";
import { notify } from "./email";
import { siteUrl } from "./env";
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

/** Tells the owner once when most of a month's credits are gone, and once when all are. */
export async function warnIfLow(account: Account) {
  const c = await credits(account);
  const level = c.leftMicros <= 0 ? "all" : c.used >= c.limit * 0.8 ? "most" : null;
  if (!level) return;
  const mark = `${c.renews.slice(0, 10)} ${c.limit} ${level}`;
  const mine = await must(db().from("accounts").update({ credits_warned: mark }).eq("id", account.id).neq("credits_warned", mark).select("id"));
  if (!mine.length) return;
  const renews = new Date(c.renews).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  const total = c.limit.toLocaleString("en-US");
  await notify(
    account.id,
    level === "all" ? "Your ModelCorp credits are used up" : "Most of your ModelCorp credits are used",
    level === "all"
      ? `You've used this month's ${total} credits. New AI work and routines wait until they renew on ${renews}, or until you upgrade. You're never charged extra.\n${siteUrl()}/app/settings#plan`
      : `You've used ${c.used.toLocaleString("en-US")} of this month's ${total} credits. They renew on ${renews}. When they run out, new AI work waits. You're never charged extra.\n${siteUrl()}/app/settings#plan`,
  );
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
