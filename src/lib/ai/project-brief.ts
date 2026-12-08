import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ANTHROPIC_MODEL, integrations } from "@/lib/config";
import { STATUS_LABEL } from "@/lib/projects/types";
import { AIRequestError, NotConfiguredError } from "./errors";

/**
 * AI project brief for staff: a summary, health, risks, recommended next steps
 * and a draft homeowner update, written from the project's records.
 * Advisory only: it reads data and writes text. It never approves, pays,
 * schedules or changes anything, and its output is never sent to anyone.
 */

export const BriefSchema = z.object({
  health: z.enum(["on_track", "needs_attention", "at_risk"]).describe("Overall project health judged only from the records given"),
  summary: z.string().describe("3-5 sentences: where the project stands, what happened recently, what's next"),
  risks: z.array(z.object({ title: z.string(), detail: z.string() })).max(6).describe("Concrete risks visible in the records; empty if none"),
  next_steps: z.array(z.object({ action: z.string(), who: z.string().describe("Role, e.g. project manager, owner, contractor") })).max(8),
  customer_update: z.string().describe("A short, friendly progress note a staff member could edit and post to the homeowner. No prices, costs, margins, internal notes or contractor disputes."),
  missing_info: z.array(z.string()).max(6).describe("Records that are missing and would make the picture clearer, e.g. no target end date"),
});
export type ProjectBrief = z.infer<typeof BriefSchema>;

const SYSTEM = `You are the project operations assistant for Model Corp., a residential design-build remodeling company. Staff ask you for a brief on one project. You get a snapshot of its records.

Rules:
- Use only the records given. Never invent dates, amounts, names, inspections or events. If something isn't in the records, say it's not recorded (put it in missing_info).
- You advise; people decide. Never say anything is approved, paid, scheduled, permitted or code compliant unless the records say so. Do not recommend approving a change order, invoice or payment as a conclusion; recommend reviewing it, with what to check.
- Licensed work (structural, plumbing, electrical, HVAC, roofing) is done and verified by licensed contractors; don't suggest otherwise.
- Be specific and brief. Refer to items by their titles and dates as given.
- The customer_update is for the homeowner: plain, warm, factual, no costs or margins, no internal notes, no blame.`;

let client: Anthropic | null = null;
function getClient() {
  if (!integrations.anthropic()) throw new NotConfiguredError("Anthropic (Claude)", ["ANTHROPIC_API_KEY"]);
  client ??= new Anthropic();
  return client;
}

const cut = (s: unknown, n = 400) => (s == null ? "" : String(s).replace(/\s+/g, " ").trim().slice(0, n));

/** A plain-text snapshot of the project's records. Money only for finance roles. */
export async function projectSnapshot(supabase: SupabaseClient, projectId: string, finance: boolean): Promise<string | null> {
  const today = new Date().toISOString().slice(0, 10);
  const [{ data: p }, ms, tasks, reports, cos, inv, walk, warranty, appts, prof] = await Promise.all([
    supabase.from("projects").select("name, room_type, status, start_on, target_end_on, completed_on, budget_min, budget_max, property_address, created_at").eq("id", projectId).maybeSingle(),
    supabase.from("project_milestones").select("title, status, planned_on, done_on").eq("project_id", projectId).order("sort"),
    supabase.from("project_tasks").select("title, status, priority, due_on, blocked_reason, completed_at, contractors(business_name)").eq("project_id", projectId).limit(100),
    supabase.from("daily_reports").select("report_date, work_completed, problems, delays, safety").eq("project_id", projectId).eq("status", "submitted").order("report_date", { ascending: false }).limit(6),
    supabase.from("change_orders").select("number, title, status, customer_status, schedule_days, customer_price_cents, created_at").eq("project_id", projectId),
    supabase.from("contractor_invoices").select("amount_cents, status, due_on, created_at").eq("project_id", projectId),
    supabase.from("walkthrough_items").select("title, status").eq("project_id", projectId),
    supabase.from("warranty_requests").select("title, status, created_at").eq("project_id", projectId),
    supabase.from("appointments").select("kind, title, status, starts_at").eq("project_id", projectId).gte("starts_at", new Date(Date.now() - 14 * 864e5).toISOString()).order("starts_at").limit(20),
    finance ? supabase.from("project_profitability").select("contract_price_cents, revenue_cents, projected_cost_cents, gross_margin, received_cents, customer_balance_cents, owed_to_vendors_cents").eq("project_id", projectId).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!p) return null;
  const $ = (c: unknown) => (c == null ? "not recorded" : `$${(Number(c) / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`);
  const L: string[] = [];
  L.push(`Today: ${today}`);
  L.push(`Project: ${p.name} (${p.room_type}). Status: ${STATUS_LABEL[p.status] ?? p.status}. Created ${String(p.created_at).slice(0, 10)}.`);
  L.push(`Start: ${p.start_on ?? "not recorded"}. Target completion: ${p.target_end_on ?? "not recorded"}. Completed: ${p.completed_on ?? "no"}.`);
  L.push("\nMilestones:");
  for (const m of ms.data ?? []) L.push(`- ${m.title}: ${m.status}${m.planned_on ? `, planned ${m.planned_on}` : ""}${m.done_on ? `, done ${m.done_on}` : ""}`);
  if (!ms.data?.length) L.push("- none recorded");
  L.push("\nTasks (open and recent):");
  for (const t of (tasks.data ?? []) as Record<string, unknown>[]) {
    const k = Array.isArray(t.contractors) ? t.contractors[0] : t.contractors;
    L.push(`- ${cut(t.title, 120)} [${t.status}, ${t.priority}]${t.due_on ? ` due ${t.due_on}${(t.due_on as string) < today && !["completed", "approved"].includes(t.status as string) ? " (OVERDUE)" : ""}` : ""}${k ? `, ${(k as { business_name: string }).business_name}` : ""}${t.blocked_reason ? `, blocked: ${cut(t.blocked_reason, 160)}` : ""}`);
  }
  if (!tasks.data?.length) L.push("- none recorded");
  L.push("\nRecent daily reports:");
  for (const r of reports.data ?? []) L.push(`- ${r.report_date}: done: ${cut(r.work_completed, 300) || "—"}${r.problems ? `; problems: ${cut(r.problems, 200)}` : ""}${r.delays ? `; delays: ${cut(r.delays, 200)}` : ""}${r.safety ? `; safety: ${cut(r.safety, 160)}` : ""}`);
  if (!reports.data?.length) L.push("- none submitted");
  L.push("\nChange orders:");
  for (const c of cos.data ?? []) L.push(`- #${c.number} ${cut(c.title, 120)}: review ${c.status}, homeowner ${c.customer_status}${c.schedule_days ? `, schedule impact ${c.schedule_days} days` : ""}${finance && c.customer_price_cents != null ? `, customer price ${$(c.customer_price_cents)}` : ""}`);
  if (!cos.data?.length) L.push("- none");
  const invs = inv.data ?? [];
  L.push(`\nContractor invoices: ${invs.length} total; ${invs.filter((i) => i.status === "submitted").length} awaiting review; ${invs.filter((i) => i.status === "approved").length} approved and unpaid.${finance ? ` Unpaid amount ${$(invs.filter((i) => ["submitted", "approved"].includes(i.status)).reduce((a, i) => a + Number(i.amount_cents), 0))}.` : ""}`);
  const w = walk.data ?? [];
  if (w.length) L.push(`\nWalkthrough punch list: ${w.filter((x) => x.status === "open").length} open, ${w.filter((x) => x.status === "fixed").length} fixed awaiting homeowner, ${w.filter((x) => x.status === "accepted").length} accepted. Open: ${w.filter((x) => x.status === "open").map((x) => cut(x.title, 80)).join("; ")}`);
  if (warranty.data?.length) L.push(`\nWarranty requests: ${warranty.data.map((x) => `${cut(x.title, 80)} (${x.status})`).join("; ")}`);
  L.push("\nCalendar (last 14 days onward):");
  for (const a of appts.data ?? []) L.push(`- ${String(a.starts_at).slice(0, 16).replace("T", " ")} UTC ${a.title ?? a.kind} [${a.status}]`);
  if (!appts.data?.length) L.push("- nothing scheduled");
  if (finance && prof.data) {
    const f = prof.data as Record<string, unknown>;
    L.push(`\nFinancials (staff only, never for the homeowner): contract ${$(f.contract_price_cents)}, Model Corp. revenue ${$(f.revenue_cents)}, projected cost ${$(f.projected_cost_cents)}, projected margin ${f.gross_margin == null ? "not recorded" : `${(Number(f.gross_margin) * 100).toFixed(1)}%`}, received ${$(f.received_cents)}, balance due ${$(f.customer_balance_cents)}, owed to vendors ${$(f.owed_to_vendors_cents)}.`);
  }
  return L.join("\n").slice(0, 40000);
}

export async function generateBrief(snapshot: string): Promise<{ brief: ProjectBrief; model: string; usage: { input: number; output: number } }> {
  const anthropic = getClient();
  try {
    const response = await anthropic.beta.messages.parse({
      model: ANTHROPIC_MODEL,
      max_tokens: 8000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: { effort: "medium", format: betaZodOutputFormat(BriefSchema) },
      messages: [{ role: "user", content: `Write the project brief from these records.\n\n${snapshot}` }],
    });
    if (response.stop_reason === "refusal") throw new AIRequestError("The model declined to write this brief.", 422);
    if (response.stop_reason === "max_tokens") throw new AIRequestError("The brief was cut off. Try again.");
    if (!response.parsed_output) throw new AIRequestError("The brief could not be read.");
    return { brief: response.parsed_output, model: response.model, usage: { input: response.usage.input_tokens, output: response.usage.output_tokens } };
  } catch (err) {
    if (err instanceof AIRequestError) throw err;
    if (err instanceof Anthropic.AuthenticationError) throw new AIRequestError("The Anthropic API key was rejected.", 500);
    if (err instanceof Anthropic.RateLimitError) throw new AIRequestError("AI is rate limited right now. Try again shortly.", 429);
    if (err instanceof Anthropic.APIError) throw new AIRequestError(`Anthropic API error (${err.status}): ${err.message}`);
    throw err;
  }
}
