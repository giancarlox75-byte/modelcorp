"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { CATEGORIES, COST_STATUSES, IN_KINDS, METHODS, OUT_KINDS, isFinanceRole, parseDollars } from "@/lib/finance/types";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const uuid = z.string().uuid();
const optUuid = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().uuid().nullable());
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().trim().max(max).nullable());
const optDate = z.preprocess((v) => (v === "" || v == null ? null : v), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").nullable());

/** Dollar field → cents. Blank allowed when optional. */
const dollars = (label: string, required: boolean) =>
  z.unknown().transform((v, ctx) => {
    const c = parseDollars(v);
    if (c === null) {
      if (required) ctx.addIssue({ code: "custom", message: `Enter ${label}` });
      return null;
    }
    if (Number.isNaN(c)) {
      ctx.addIssue({ code: "custom", message: "Use a dollar amount like 12500 or 12,500.50" });
      return null;
    }
    if (c > 100_000_000_00) ctx.addIssue({ code: "custom", message: "Amount is too large" });
    return c;
  });

async function finance() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!isFinanceRole(profile?.role)) return { error: "Only the owner or an administrator can change project financials." } as const;
  return { supabase, user } as const;
}

function fail(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { error: "Please check the highlighted fields.", fieldErrors };
}

const done = (projectId: string): ActionState => {
  revalidatePath(`/app/projects/${projectId}/financials`);
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app");
  return { ok: true };
};

/* ─── Deal: delivery arrangement and contract price ─── */

const DealInput = z.object({
  delivery_model: z.enum(["partner_gc_prime", "modelcorp_prime"]),
  prime_contractor_id: optUuid,
  contract_price: dollars("a contract price", false),
  contractor_price: dollars("the contractor's price", false),
  fee: dollars("the fee", false),
  contract_signed_on: optDate,
  notes: optText(4000),
});

export async function saveDeal(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success) return { error: "Unknown project." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const parsed = DealInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;
  if (d.contract_signed_on && d.contract_price == null) return { error: "Add the contract price before recording a signed date.", fieldErrors: { contract_price: "Required once signed" } };

  if (d.prime_contractor_id) {
    const { data: gc } = await f.supabase.from("contractors").select("id, is_general_contractor").eq("id", d.prime_contractor_id).maybeSingle();
    if (!gc) return { error: "That contractor no longer exists.", fieldErrors: { prime_contractor_id: "Not found" } };
    if (!gc.is_general_contractor) return { error: "Only a contractor marked as a general contractor can be prime.", fieldErrors: { prime_contractor_id: "Not a general contractor" } };
  }

  const row = {
    project_id: projectId,
    delivery_model: d.delivery_model,
    // When Model Corp. is prime there is no partner GC on the contract.
    prime_contractor_id: d.delivery_model === "partner_gc_prime" ? d.prime_contractor_id : null,
    contract_price_cents: d.contract_price,
    contractor_price_cents: d.delivery_model === "partner_gc_prime" ? d.contractor_price : null,
    fee_cents: d.delivery_model === "partner_gc_prime" ? d.fee : null,
    fee_pct: d.delivery_model === "partner_gc_prime" && d.fee != null && d.contract_price ? Math.round((d.fee / d.contract_price) * 10000) / 100 : null,
    contract_signed_on: d.contract_signed_on,
    notes: d.notes,
    updated_by: f.user.id,
  };
  const { error } = await f.supabase.from("project_financials").upsert(row, { onConflict: "project_id" });
  if (error) return { error: error.message };

  // A signed contract moves the project forward; never move it backwards.
  if (d.contract_signed_on) {
    await f.supabase.from("projects").update({ status: "contracted", updated_at: new Date().toISOString() }).eq("id", projectId).in("status", ["draft", "designing", "design_approved", "estimate_requested", "quoted"]);
  }
  return done(projectId);
}

/* ─── Cost lines ─── */

const CostInput = z.object({
  category: z.enum(CATEGORIES as [string, ...string[]]),
  description: z.string().trim().min(1, "Describe the cost").max(300),
  contractor_id: optUuid,
  vendor_name: optText(160),
  budget: dollars("a budgeted amount", true),
  committed: dollars("a committed amount", false),
  status: z.enum(COST_STATUSES as [string, ...string[]]),
  invoice_number: optText(80),
  invoice_due_on: optDate,
  notes: optText(2000),
});

function costRow(d: z.infer<typeof CostInput>) {
  return {
    category: d.category,
    description: d.description,
    contractor_id: d.contractor_id,
    vendor_name: d.contractor_id ? null : d.vendor_name,
    budget_cents: d.budget ?? 0,
    committed_cents: d.committed,
    status: d.status,
    invoice_number: d.invoice_number,
    invoice_due_on: d.invoice_due_on,
    notes: d.notes,
  };
}

function costRules(d: z.infer<typeof CostInput>): ActionState | null {
  if (["committed", "invoiced", "paid"].includes(d.status) && d.committed == null)
    return { error: "A committed, invoiced or paid cost needs the agreed amount.", fieldErrors: { committed: "Enter the agreed amount" } };
  return null;
}

export async function addCost(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success) return { error: "Unknown project." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const parsed = CostInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error);
  const rule = costRules(parsed.data);
  if (rule) return rule;
  const { error } = await f.supabase.from("project_costs").insert({ ...costRow(parsed.data), project_id: projectId, created_by: f.user.id });
  if (error) return { error: error.message };
  return done(projectId);
}

export async function updateCost(projectId: string, costId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(costId).success) return { error: "Unknown cost line." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const parsed = CostInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error);
  const rule = costRules(parsed.data);
  if (rule) return rule;
  const { error } = await f.supabase.from("project_costs").update(costRow(parsed.data)).eq("id", costId).eq("project_id", projectId);
  if (error) return { error: error.message };
  return done(projectId);
}

export async function deleteCost(projectId: string, costId: string): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(costId).success) return { error: "Unknown cost line." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const { count } = await f.supabase.from("project_ledger").select("id", { count: "exact", head: true }).eq("cost_id", costId).eq("status", "completed");
  if (count) return { error: "This cost has recorded payments. Mark it void instead of deleting it, so the payment history stays intact." };
  const { error } = await f.supabase.from("project_costs").delete().eq("id", costId).eq("project_id", projectId);
  if (error) return { error: error.message };
  return done(projectId);
}

/* ─── Ledger: money in and out ─── */

const LedgerInput = z
  .object({
    direction: z.enum(["in", "out"]),
    kind: z.enum([...IN_KINDS, ...OUT_KINDS] as [string, ...string[]]),
    amount: dollars("an amount", true),
    status: z.enum(["scheduled", "completed"]),
    due_on: optDate,
    completed_on: optDate,
    cost_id: optUuid,
    method: z.preprocess((v) => (v === "" || v == null ? null : v), z.enum(METHODS).nullable()),
    reference: optText(120),
    notes: optText(2000),
  })
  .superRefine((d, ctx) => {
    const allowed = d.direction === "in" ? (IN_KINDS as string[]) : (OUT_KINDS as string[]);
    if (!allowed.includes(d.kind)) ctx.addIssue({ code: "custom", path: ["kind"], message: "Not valid for this direction" });
    if (d.status === "completed" && !d.completed_on) ctx.addIssue({ code: "custom", path: ["completed_on"], message: "Enter the date it was paid" });
    if (d.amount === 0) ctx.addIssue({ code: "custom", path: ["amount"], message: "Must be more than $0" });
  });

export async function addLedgerEntry(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success) return { error: "Unknown project." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const parsed = LedgerInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;

  let contractor_id: string | null = null;
  if (d.cost_id) {
    if (d.direction !== "out") return { error: "Only payments out can be linked to a cost line." };
    const { data: cost } = await f.supabase.from("project_costs").select("id, contractor_id").eq("id", d.cost_id).eq("project_id", projectId).maybeSingle();
    if (!cost) return { error: "That cost line isn't on this project.", fieldErrors: { cost_id: "Not found" } };
    contractor_id = cost.contractor_id;
  }

  const { error } = await f.supabase.from("project_ledger").insert({
    project_id: projectId,
    direction: d.direction,
    kind: d.kind,
    amount_cents: d.amount,
    status: d.status,
    due_on: d.due_on,
    completed_on: d.status === "completed" ? d.completed_on : null,
    cost_id: d.cost_id,
    contractor_id,
    method: d.method,
    reference: d.reference,
    notes: d.notes,
    created_by: f.user.id,
  });
  if (error) return { error: error.message };
  return done(projectId);
}

export async function setLedgerStatus(projectId: string, entryId: string, status: "completed" | "cancelled" | "scheduled", date?: string): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(entryId).success) return { error: "Unknown entry." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const on = date ?? new Date().toISOString().slice(0, 10);
  if (status === "completed" && !/^\d{4}-\d{2}-\d{2}$/.test(on)) return { error: "Use a valid date." };
  const { error } = await f.supabase
    .from("project_ledger")
    .update({ status, completed_on: status === "completed" ? on : null })
    .eq("id", entryId)
    .eq("project_id", projectId);
  if (error) return { error: error.message };
  return done(projectId);
}

export async function deleteLedgerEntry(projectId: string, entryId: string): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success || !uuid.safeParse(entryId).success) return { error: "Unknown entry." };
  const f = await finance();
  if ("error" in f) return { error: f.error };
  const { data: row } = await f.supabase.from("project_ledger").select("status").eq("id", entryId).eq("project_id", projectId).maybeSingle();
  if (!row) return { error: "Entry not found." };
  if (row.status === "completed") return { error: "Recorded payments can't be deleted. Cancel it instead, so there's a record." };
  const { error } = await f.supabase.from("project_ledger").delete().eq("id", entryId).eq("project_id", projectId);
  if (error) return { error: error.message };
  return done(projectId);
}
