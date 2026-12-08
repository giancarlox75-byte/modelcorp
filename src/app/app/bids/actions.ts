"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import type { QuoteInput } from "@/lib/bids/types";

export type BidResult = { ok: true } | { ok: false; error: string };

const Id = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();
const Quote = z.object({
  items: z.array(z.object({ description: z.string().max(300), trade: z.string().max(40).optional(), amount_cents: z.number().int().min(0) })).min(1, "Add at least one line.").max(100),
  notes: z.string().max(4000),
  exclusions: z.string().max(4000),
  measurements_verified: z.boolean(),
  valid_until: day,
  start_available_on: day,
  duration_days: z.number().int().min(1).max(730).nullable(),
});

const fail = (e: { code?: string; message: string } | null, fallback: string): BidResult => ({
  ok: false,
  error: e && (e.code === "22023" || e.code === "42501") ? e.message : fallback,
});

function refresh(projectId?: string) {
  revalidatePath("/app/bids", "layout");
  if (projectId) revalidatePath(`/app/projects/${projectId}/bids`);
  revalidatePath("/app");
}

async function session() {
  const s = await getSessionProfile();
  if (!s.user) return null;
  return s;
}

function quoteArgs(p_assignment: string, q: QuoteInput) {
  return {
    p_assignment,
    p_items: q.items.map((i) => ({ description: i.description.trim(), trade: i.trade || "general", amount_cents: i.amount_cents })),
    p_notes: q.notes,
    p_exclusions: q.exclusions,
    p_verified: q.measurements_verified,
    p_valid_until: q.valid_until,
    p_start: q.start_available_on,
    p_duration: q.duration_days,
  };
}

/* ───────── Contractor ───────── */

export async function respondInvite(assignmentId: string, accept: boolean): Promise<BidResult> {
  if (!Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const s = await session();
  if (!s) return { ok: false, error: "Your session ended. Sign in again." };
  const { error } = await s.supabase.rpc("respond_bid_invite", { p_assignment: assignmentId, p_accept: accept });
  if (error) return fail(error, "Couldn't save your answer.");
  refresh();
  return { ok: true };
}

export async function submitQuote(assignmentId: string, input: QuoteInput): Promise<BidResult> {
  if (!Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const q = Quote.safeParse(input);
  if (!q.success) return { ok: false, error: q.error.issues[0]?.message ?? "Check the quote." };
  const s = await session();
  if (!s) return { ok: false, error: "Your session ended. Sign in again." };
  const { error } = await s.supabase.rpc("submit_quote", quoteArgs(assignmentId, q.data));
  if (error) return fail(error, "Couldn't submit the quote.");
  refresh();
  return { ok: true };
}

export async function withdrawQuote(assignmentId: string): Promise<BidResult> {
  if (!Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const s = await session();
  if (!s) return { ok: false, error: "Your session ended. Sign in again." };
  const { error } = await s.supabase.rpc("withdraw_quote", { p_assignment: assignmentId });
  if (error) return fail(error, "Couldn't withdraw the quote.");
  refresh();
  return { ok: true };
}

/* ───────── Staff ───────── */

const STAFF = ["owner", "admin", "consultant"];
async function staff() {
  const s = await session();
  if (!s || !STAFF.includes(s.profile?.role ?? "")) return null;
  return s;
}

export type InviteState = { ok?: boolean; error?: string } | undefined;

/** Invite a contractor to bid on a project. */
export async function inviteToBid(projectId: string, _: InviteState, form: FormData): Promise<InviteState> {
  if (!Id.safeParse(projectId).success) return { error: "Unknown project." };
  const s = await staff();
  if (!s) return { error: "Staff only." };
  const contractorId = String(form.get("contractor_id") ?? "");
  if (!Id.safeParse(contractorId).success) return { error: "Choose a contractor." };
  const scope = String(form.get("scope") ?? "").trim().slice(0, 20000);
  if (!scope) return { error: "Describe the scope you want priced." };
  const due = String(form.get("bid_due_on") ?? "");
  const bid_due_on = /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null;
  const { data: existing } = await s.supabase.from("project_assignments").select("id, status").eq("project_id", projectId).eq("contractor_id", contractorId).maybeSingle();
  if (existing) {
    if (existing.status === "active" || existing.status === "completed") return { error: "That contractor is already hired on this project." };
    const { error } = await s.supabase.from("project_assignments").update({ status: "invited", scope, bid_due_on, invited_by: s.user.id, responded_at: null }).eq("id", existing.id);
    if (error) return { error: error.message };
  } else {
    const { error } = await s.supabase.from("project_assignments").insert({ project_id: projectId, contractor_id: contractorId, status: "invited", scope, bid_due_on, invited_by: s.user.id });
    if (error) return { error: error.message };
  }
  refresh(projectId);
  return { ok: true };
}

export async function updateBidRequest(projectId: string, assignmentId: string, scope: string, due: string | null): Promise<BidResult> {
  if (!Id.safeParse(projectId).success || !Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const s = await staff();
  if (!s) return { ok: false, error: "Staff only." };
  const { error } = await s.supabase.from("project_assignments").update({ scope: scope.trim().slice(0, 20000), bid_due_on: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null }).eq("id", assignmentId).eq("project_id", projectId);
  if (error) return { ok: false, error: error.message };
  refresh(projectId);
  return { ok: true };
}

export async function recordQuote(projectId: string, assignmentId: string, input: QuoteInput): Promise<BidResult> {
  if (!Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const q = Quote.safeParse(input);
  if (!q.success) return { ok: false, error: q.error.issues[0]?.message ?? "Check the quote." };
  const s = await staff();
  if (!s) return { ok: false, error: "Staff only." };
  const { error } = await s.supabase.rpc("record_quote", quoteArgs(assignmentId, q.data));
  if (error) return fail(error, "Couldn't save the quote.");
  refresh(projectId);
  return { ok: true };
}

export async function awardQuote(projectId: string, quoteId: string, declineOthers: boolean): Promise<BidResult> {
  if (!Id.safeParse(quoteId).success) return { ok: false, error: "Unknown quote." };
  const s = await staff();
  if (!s) return { ok: false, error: "Staff only." };
  const { error } = await s.supabase.rpc("award_quote", { p_quote: quoteId, p_decline_others: declineOthers });
  if (error) return fail(error, "Couldn't award the quote.");
  refresh(projectId);
  revalidatePath(`/app/projects/${projectId}/financials`);
  return { ok: true };
}

export async function declineQuote(projectId: string, quoteId: string): Promise<BidResult> {
  if (!Id.safeParse(quoteId).success) return { ok: false, error: "Unknown quote." };
  const s = await staff();
  if (!s) return { ok: false, error: "Staff only." };
  const { error } = await s.supabase.rpc("decline_quote", { p_quote: quoteId });
  if (error) return fail(error, "Couldn't decline the quote.");
  refresh(projectId);
  return { ok: true };
}

export async function removeInvite(projectId: string, assignmentId: string): Promise<BidResult> {
  if (!Id.safeParse(assignmentId).success) return { ok: false, error: "Unknown bid request." };
  const s = await staff();
  if (!s) return { ok: false, error: "Staff only." };
  const { data: q } = await s.supabase.from("project_assignments").select("contractor_id, status").eq("id", assignmentId).single();
  if (!q) return { ok: false, error: "Not found." };
  if (q.status === "active" || q.status === "completed") return { ok: false, error: "This contractor is hired. Record changes in financials instead." };
  const { count } = await s.supabase.from("quotes").select("id", { count: "exact", head: true }).eq("project_id", projectId).eq("contractor_id", q.contractor_id);
  if (count) return { ok: false, error: "This contractor has a quote on file. Decline it instead, so the record is kept." };
  const { error } = await s.supabase.from("project_assignments").delete().eq("id", assignmentId);
  if (error) return { ok: false, error: error.message };
  refresh(projectId);
  return { ok: true };
}
