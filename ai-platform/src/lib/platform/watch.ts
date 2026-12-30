import "server-only";
import { db, must } from "./db";
import { sendEmail } from "./email";
import { siteUrl } from "./env";
import { dollars } from "./format";

const money = (name: string, normal: number) => {
  const n = Number(process.env[name] || normal);
  return Number.isFinite(n) && n >= 0 ? n * 1e6 : normal * 1e6;
};
/** The most all free accounts together may cost in a day. Stops someone with many throwaway accounts from running up a bill. */
export const freeBudget = () => money("FREE_DAILY_DOLLARS", 25);
export const freeIsSpent = async () => Number(await must(db().rpc("free_spent_today"))) >= freeBudget();

type Ops = { spent_today: number; spent_usual: number; free_today: number; errors_hour: number; past_due: number; signups_today: number; signups_usual: number; broken_apps: { name: string; accounts: number }[] };

/** What the founder should hear about. */
export function worries(o: Ops, budget: number, floor: number) {
  const out: [kind: string, detail: string][] = [];
  if (o.spent_today > Math.max(floor, o.spent_usual * 3)) out.push(["AI spending", `More than usual today. A usual day is ${dollars(Number(o.spent_usual))}.`]);
  if (o.free_today >= budget) out.push(["Free accounts", `Free accounts reached their shared limit of ${dollars(budget)}, so new work on Starter waits until midnight UTC. Look for many accounts from one person.`]);
  if (o.errors_hour >= 20) out.push(["Errors", "Twenty or more errors in the last hour."]);
  if (o.past_due) out.push(["Failed payments", `${o.past_due} ${o.past_due === 1 ? "account has" : "accounts have"} a failed payment.`]);
  if (o.signups_today >= Math.max(50, o.signups_usual * 5)) out.push(["Sign-ups", "Far more new accounts than usual today. It could be good news, or someone making fake ones."]);
  if (o.broken_apps.length) out.push(["Connections", `These apps stopped working for several accounts: ${o.broken_apps.map((b) => `${b.name} (${b.accounts})`).join(", ")}.`]);
  return out;
}

/** Called by the scheduler. Each worry is emailed once a day at most, and not again while nothing about it has changed. */
export async function watchOver() {
  const list = worries((await must(db().rpc("ops_numbers"))) as Ops, freeBudget(), money("ALERT_DAILY_DOLLARS", 20));
  if (!list.length) return;
  const week = new Date(Date.now() - 7 * 864e5).toISOString();
  const known = await must(db().from("alerts").select("kind, detail").in("kind", ["Failed payments", "Connections"]).gt("created_at", week));
  const fresh = list.filter(([kind, detail]) => !known.some((k) => k.kind === kind && k.detail === detail));
  if (!fresh.length) return;
  const made = await must(db().from("alerts").upsert(fresh.map(([kind, detail]) => ({ kind, detail })), { onConflict: "kind,day", ignoreDuplicates: true }).select("kind, detail"));
  if (!made.length) return;
  const to = (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
  for (const e of to) await sendEmail(e, `ModelCorp needs a look: ${made.map((m) => m.kind.toLowerCase()).join(", ")}`, `${made.map((m) => `${m.kind}: ${m.detail}`).join("\n\n")}\n\n${siteUrl()}/app/admin`);
}
