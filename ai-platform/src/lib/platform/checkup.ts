import "server-only";
import { z } from "zod";
import { metrics, type Metric, type Numbers } from "@/config/checkup";
import { today } from "./clock";
import { db, must, type Account } from "./db";

export type Finding = {
  id: string; chat_id: string | null; title: string; happened: string; evidence: string; matters: string;
  importance: "high" | "medium" | "low"; basis: "verified" | "estimate" | "missing"; action: string; request: string;
  metric: Metric | null; baseline: number | null; status: "open" | "working" | "done" | "dismissed"; created_at: string;
  source: string; period: string; impact_cents: number | null; impact_how: string; result: string; result_on: string | null;
};

export const numbers = async (a: Account) => (await must(db().rpc("business_numbers", { account: a.id, today: today(a) }))) as Numbers;

const rank = { high: 0, medium: 1, low: 2 };
export async function findings(a: Account) {
  const list = (await must(db().from("findings").select("*").eq("account_id", a.id).neq("status", "dismissed").order("created_at", { ascending: false }).limit(100))) as Finding[];
  return list.sort((x, y) => rank[x.importance] - rank[y.importance]);
}

export const findingInput = z.object({
  title: z.string().trim().min(3).max(120),
  happened: z.string().trim().min(3).max(600).describe("What happened"),
  evidence: z.string().trim().min(3).max(600).describe("Where you saw it, with figures, dates and links. If you have none, say what is missing."),
  matters: z.string().trim().min(3).max(400).describe("Why it matters to this business"),
  importance: z.enum(["high", "medium", "low"]),
  basis: z.enum(["verified", "estimate", "missing"]).describe("verified only if a tool result showed it; missing if more information is needed to know"),
  action: z.string().trim().min(3).max(40).describe("Button text for the next step, such as 'Write the follow-ups'"),
  request: z.string().trim().min(5).max(600).describe("What the person would ask you when they press it, in their words"),
  source: z.string().trim().min(2).max(120).describe("Which app, record or web page it came from, such as 'QuickBooks' or 'Your invoices'"),
  period: z.string().trim().max(80).default("").describe("The days it covers, such as 'Nov 1 to Nov 30, against October'"),
  impact: z.number().positive().max(1e9).optional().describe("What it's worth in the customer's currency, only if calculate or a tool result gives the figure. Leave it out otherwise"),
  impact_how: z.string().trim().max(200).default("").describe("How the impact was worked out, such as '3 unpaid invoices added up'. Needed with impact"),
  metric: z.enum(Object.keys(metrics) as [Metric]).optional().describe("The number that should move if this gets fixed, only if one fits"),
});

/** Saves findings, with today's number next to each so that a later look can tell whether it moved. */
export async function saveFindings(a: Account, chat_id: string, list: z.infer<typeof findingInput>[]) {
  const { count } = await db().from("findings").select("id", { count: "exact", head: true }).eq("account_id", a.id).in("status", ["open", "working"]);
  if ((count ?? 0) + list.length > 40) throw new Error("There are already many open findings. Close the ones that no longer matter first.");
  if (list.some((f) => f.impact && !f.impact_how)) throw new Error("Say how the impact was worked out, or leave it out.");
  const now = await numbers(a);
  return must(db().from("findings").insert(list.map(({ impact, ...f }) => ({ ...f, impact_cents: impact ? Math.round(impact * 100) : null, metric: f.metric ?? null, account_id: a.id, chat_id, baseline: f.metric ? now[f.metric] : null }))).select("id, title"));
}

export async function setFinding(a: Account, id: string, status: Finding["status"], result = "") {
  const row = await must(db().from("findings").update({ status, ...(result && { result, result_on: today(a) }), updated_at: new Date().toISOString() }).eq("account_id", a.id).eq("id", id).select("id, title, status, request").maybeSingle());
  if (!row) throw new Error("There's no finding with that id.");
  return row as { id: string; title: string; status: string; request: string };
}
