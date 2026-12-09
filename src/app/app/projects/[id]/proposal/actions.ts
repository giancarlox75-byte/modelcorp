"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { breakdown, totalOf, type ProposalContent } from "@/lib/proposals/types";

const STAFF = ["owner", "admin", "consultant"];
const Id = z.string().uuid();
const text = (max: number) => z.string().max(max).transform((s) => s.trim());

const Content = z.object({
  intro: text(4000),
  sections: z
    .array(
      z.object({
        title: text(160).pipe(z.string().min(1, "Every section needs a title.")),
        items: z
          .array(
            z.object({
              label: text(300).pipe(z.string().min(1, "Every line needs a description.")),
              note: text(600).optional(),
              amount_cents: z.number().int().min(0).max(100_000_000_00),
              kind: z.enum(["equipment", "material", "labor", "installation", "subcontractor", "delivery", "permit", "fee", "other"]).optional(),
              qty: z.number().min(0).max(100000).optional(),
              unit_cents: z.number().int().min(0).max(100_000_000_00).optional(),
              optional: z.boolean().optional(),
            })
            // Quantity × unit price is authoritative when both are given.
            .transform((i) => (i.qty != null && i.unit_cents != null ? { ...i, amount_cents: Math.round(i.qty * i.unit_cents) } : i)),
          )
          .max(200),
        taxable: z.boolean().optional(),
      }),
    )
    .max(30),
  show_line_prices: z.boolean(),
  scope: text(20000),
  exclusions: text(20000),
  assumptions: text(20000),
  payments: z.array(z.object({ label: text(160).pipe(z.string().min(1, "Name every payment.")), pct: z.number().min(0).max(100) })).max(12),
  terms: text(20000),
  performed_by: text(600),
  contractor: z.any().optional(),
  discount_cents: z.number().int().min(0).max(100_000_000_00).optional(),
  discount_label: text(160).optional(),
  tax_pct: z.number().min(0).max(25).optional(),
});

const Draft = z.object({
  title: text(200).pipe(z.string().min(1, "Give the proposal a title.")),
  estimate_id: Id.nullable(),
  markup_pct: z.number().min(0).max(300),
  valid_until: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  content: Content,
  // Partner contractor holds the contract.
  delivery_model: z.enum(["partner_gc_prime", "modelcorp_prime"]),
  contractor_id: Id.nullable(),
  quote_id: Id.nullable(),
  fee_pct: z.number().min(0).max(90).nullable(),
  contractor_price_cents: z.number().int().min(0).nullable(),
  contractor_approved: z.boolean(),
});
export type ProposalDraft = z.input<typeof Draft>;
export type ProposalActionResult = { ok: true; id: string; token?: string } | { ok: false; error: string };

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!STAFF.includes(profile?.role ?? "")) return { error: "Proposals are written by the Model Corp. team." } as const;
  return { supabase, user } as const;
}

/**
 * Save the working draft. A project has at most one draft: it is updated in
 * place. Once a proposal has been sent, editing starts a new revision; the
 * sent one stays untouched until the new revision is sent.
 */
export async function saveProposal(projectId: string, input: ProposalDraft): Promise<ProposalActionResult> {
  if (!Id.safeParse(projectId).success) return { ok: false, error: "Unknown project." };
  const s = await staff();
  if ("error" in s) return { ok: false, error: s.error ?? "Not allowed." };
  const parsed = Draft.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the proposal and try again." };
  const d = parsed.data;
  const content = { ...(d.content as ProposalContent), contractor: undefined };
  const partner = d.delivery_model === "partner_gc_prime";

  // The cost basis is the saved estimate's total, read on the server.
  let cost: number | null = null;
  if (d.estimate_id) {
    const { data: est } = await s.supabase.from("estimates").select("total_cents").eq("id", d.estimate_id).eq("project_id", projectId).maybeSingle();
    if (!est) return { ok: false, error: "That estimate isn't on this project." };
    cost = est.total_cents;
  }

  const total = totalOf(content);
  // Sales tax is passed through to whoever collects it, never counted as fee.
  const preTax = total - breakdown(content).tax;
  if (partner && d.quote_id) {
    const { data: q } = await s.supabase.from("quotes").select("contractor_id, total_cents").eq("id", d.quote_id).eq("project_id", projectId).maybeSingle();
    if (!q || q.contractor_id !== d.contractor_id) return { ok: false, error: "That quote isn't from the selected contractor on this project." };
  }
  const contractorPrice = partner ? d.contractor_price_cents : null;
  const row = {
    title: d.title,
    estimate_id: d.estimate_id,
    markup_pct: partner ? null : d.markup_pct,
    valid_until: d.valid_until,
    content,
    total_cents: total,
    cost_basis_cents: partner ? contractorPrice : cost,
    delivery_model: d.delivery_model,
    contractor_id: partner ? d.contractor_id : null,
    quote_id: partner ? d.quote_id : null,
    fee_pct: partner ? d.fee_pct : null,
    contractor_price_cents: contractorPrice,
    fee_cents: partner && contractorPrice != null ? Math.max(preTax - contractorPrice, 0) : null,
    contractor_approved_at: partner && d.contractor_approved ? new Date().toISOString() : null,
    contractor_approved_by: partner && d.contractor_approved ? s.user.id : null,
  };

  const { data: latest } = await s.supabase.from("proposals").select("id, revision, status").eq("project_id", projectId).order("revision", { ascending: false }).limit(1).maybeSingle();
  if (latest?.status === "draft") {
    const { error } = await s.supabase.from("proposals").update(row).eq("id", latest.id);
    if (error) return { ok: false, error: error.message };
    revalidate(projectId);
    return { ok: true, id: latest.id };
  }
  if (latest?.status === "approved") return { ok: false, error: "This project's proposal is signed. Changes after signing are made by change order." };
  const { data, error } = await s.supabase
    .from("proposals")
    .insert({ ...row, project_id: projectId, revision: (latest?.revision ?? 0) + 1, status: "draft", created_by: s.user.id })
    .select("id")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "Couldn't save the proposal." };
  revalidate(projectId);
  return { ok: true, id: data.id };
}

/** Send the draft: it gets its private link, and any earlier open revision is replaced. */
export async function sendProposal(projectId: string, proposalId: string): Promise<ProposalActionResult> {
  if (!Id.safeParse(projectId).success || !Id.safeParse(proposalId).success) return { ok: false, error: "Unknown proposal." };
  const s = await staff();
  if ("error" in s) return { ok: false, error: s.error ?? "Not allowed." };
  const { data: p } = await s.supabase
    .from("proposals")
    .select("id, status, revision, total_cents, content, valid_until, delivery_model, contractor_id, contractor_price_cents, contractor_approved_at")
    .eq("id", proposalId)
    .eq("project_id", projectId)
    .single();
  if (!p) return { ok: false, error: "Proposal not found." };
  if (p.status !== "draft") return { ok: false, error: "Only a draft can be sent." };
  const c = p.content as ProposalContent;
  if (!c.sections?.length || !p.total_cents) return { ok: false, error: "Add priced work before sending." };
  const pctSum = (c.payments ?? []).reduce((a, m) => a + m.pct, 0);
  if (!c.payments?.length || Math.abs(pctSum - 100) > 0.001) return { ok: false, error: `The payment schedule adds up to ${pctSum}%. It must total 100%.` };
  if (p.valid_until && p.valid_until < new Date().toISOString().slice(0, 10)) return { ok: false, error: "The valid-until date has passed. Pick a later date." };

  // Partner arrangement: the agreement is with a verified, licensed contractor who approved it.
  let content = c;
  if (p.delivery_model === "partner_gc_prime") {
    if (!p.contractor_id) return { ok: false, error: "Choose the contractor who holds this agreement." };
    const { data: k } = await s.supabase.from("contractors").select("business_name, status, is_general_contractor, license_number, license_state, phone, email, address, insurance_carrier, insurance_expires_on").eq("id", p.contractor_id).single();
    if (!k) return { ok: false, error: "That contractor no longer exists." };
    if (!k.is_general_contractor) return { ok: false, error: `${k.business_name} isn't marked as a general contractor, so they can't hold the agreement.` };
    if (k.status !== "verified" || !k.license_number) return { ok: false, error: `Verify ${k.business_name}'s license and insurance (and add the license number) under Contractors before sending.` };
    if (k.insurance_expires_on && k.insurance_expires_on < new Date().toISOString().slice(0, 10)) return { ok: false, error: `${k.business_name}'s insurance on file has expired. Update it under Contractors.` };
    if (p.contractor_price_cents == null) return { ok: false, error: "Enter the contractor's price, or price the proposal from their quote." };
    if (p.contractor_price_cents > p.total_cents) return { ok: false, error: "The customer price is below the contractor's price." };
    if (!p.contractor_approved_at) return { ok: false, error: `Confirm ${k.business_name} approved this proposal before sending.` };
    content = { ...c, contractor: { name: k.business_name, license_number: k.license_number, license_state: k.license_state, phone: k.phone, email: k.email, address: k.address, insurance_carrier: k.insurance_carrier } };
  }

  const token = randomBytes(32).toString("hex");
  const { error } = await s.supabase.from("proposals").update({ status: "sent", public_token: token, sent_at: new Date().toISOString(), sent_by: s.user.id, content }).eq("id", p.id).eq("status", "draft");
  if (error) return { ok: false, error: error.message };
  await s.supabase.from("proposals").update({ status: "revised" }).eq("project_id", projectId).lt("revision", p.revision).in("status", ["sent", "viewed"]);

  const { data: project } = await s.supabase.from("projects").select("status, lead_id").eq("id", projectId).single();
  if (project && ["draft", "designing", "design_approved", "estimate_requested"].includes(project.status)) {
    await s.supabase.from("projects").update({ status: "quoted" }).eq("id", projectId);
  }
  if (project?.lead_id) {
    await s.supabase.from("leads").update({ status: "proposal_sent" }).eq("id", project.lead_id).in("status", ["new", "contacted", "consult_scheduled", "consult_done"]);
  }
  revalidate(projectId);
  return { ok: true, id: p.id, token };
}

/** Throw away the unsent draft. */
export async function discardDraft(projectId: string, proposalId: string): Promise<ProposalActionResult> {
  if (!Id.safeParse(projectId).success || !Id.safeParse(proposalId).success) return { ok: false, error: "Unknown proposal." };
  const s = await staff();
  if ("error" in s) return { ok: false, error: s.error ?? "Not allowed." };
  const { error } = await s.supabase.from("proposals").delete().eq("id", proposalId).eq("project_id", projectId).eq("status", "draft");
  if (error) return { ok: false, error: error.message };
  revalidate(projectId);
  return { ok: true, id: proposalId };
}

function revalidate(projectId: string) {
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath(`/app/projects/${projectId}/proposal`);
  revalidatePath("/app/proposals");
  revalidatePath("/app");
}
