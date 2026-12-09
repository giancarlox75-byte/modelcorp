"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import type { JobState } from "@/app/app/jobsite/actions";
import { ASSESSMENT_AREAS, AREA_CATEGORY, AREA_LABEL, PRIORITY_LABEL } from "@/lib/modernization";
import { DEFAULT_ASSUMPTIONS, DEFAULT_PAYMENTS, DEFAULT_TERMS, type ProposalContent, type ProposalSection } from "@/lib/proposals/types";
import { saveProposal } from "@/app/app/projects/[id]/proposal/actions";
import { site } from "@/lib/site";

const Id = z.string().uuid();
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : (v ?? null));
const txt = (max: number) => z.preprocess(blank, z.string().trim().max(max).nullable());
const int = (min: number, max: number) => z.preprocess(blank, z.coerce.number().int().min(min).max(max).nullable());
const money = z.preprocess(
  (v) => (blank(v) == null ? null : Number(String(v).replace(/[$,\s]/g, ""))),
  z.number({ message: "Enter a dollar amount" }).finite().nonnegative().max(10_000_000).nullable(),
);
const AREAS = ASSESSMENT_AREAS.map((a) => a.k) as [string, ...string[]];

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) return { error: "Assessments are prepared by ModelCorp staff." } as const;
  return { supabase, user } as const;
}
const refresh = (id: string) => {
  revalidatePath(`/app/assessments/${id}`);
  revalidatePath("/app/assessments");
};

/** Start an assessment for a lead or a project, prefilled from what we know. */
export async function createAssessment(form: FormData) {
  const s = await staff();
  if ("error" in s) redirect("/app");
  const lead = String(form.get("lead_id") ?? "");
  const project = String(form.get("project_id") ?? "");
  const row: Record<string, unknown> = { created_by: s.user.id };
  if (Id.safeParse(project).success) {
    const { data: p } = await s.supabase.from("projects").select("id, lead_id, property_address").eq("id", project).maybeSingle();
    if (!p) redirect("/app/assessments");
    Object.assign(row, { project_id: p.id, lead_id: p.lead_id, property_address: p.property_address });
  } else if (Id.safeParse(lead).success) {
    const { data: l } = await s.supabase.from("leads").select("id, address_line1, city, region, postal_code, message, budget_range").eq("id", lead).maybeSingle();
    if (!l) redirect("/app/assessments");
    const addr = [l.address_line1, [l.city, [l.region, l.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ");
    Object.assign(row, { lead_id: l.id, property_address: addr || null, goals: l.message ? String(l.message).slice(0, 4000) : null });
  } else redirect("/app/assessments");
  const { data, error } = await s.supabase.from("home_assessments").insert(row).select("id").single();
  if (error || !data) redirect("/app/assessments?error=create");
  redirect(`/app/assessments/${data.id}`);
}

const Details = z.object({
  title: z.string().trim().min(1).max(160),
  property_address: txt(300),
  home_age_years: int(0, 400),
  square_feet: int(100, 100000),
  stories: int(1, 10),
  goals: txt(4000),
  priorities: txt(2000),
  budget_note: txt(300),
  summary: txt(4000),
});

export async function saveDetails(id: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown assessment." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const f = (k: string) => form.get(k);
  const p = Details.safeParse({
    title: f("title") || "Home Intelligence Assessment", property_address: f("property_address"), home_age_years: f("home_age_years"), square_feet: f("square_feet"),
    stories: f("stories"), goals: f("goals"), priorities: f("priorities"), budget_note: f("budget_note"), summary: f("summary"),
  });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const findings: Record<string, { rating: number | null; notes: string | null }> = {};
  for (const a of AREAS) {
    const r = Number(f(`rating_${a}`));
    const notes = String(f(`notes_${a}`) ?? "").trim().slice(0, 1500);
    if ((r >= 1 && r <= 5) || notes) findings[a] = { rating: r >= 1 && r <= 5 ? r : null, notes: notes || null };
  }
  const { error } = await s.supabase.from("home_assessments").update({ ...p.data, findings, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  refresh(id);
  return { ok: true };
}

const Rec = z
  .object({
    area: z.enum(AREAS),
    service_category: z.preprocess(blank, z.string().regex(/^[a-z][a-z0-9_]{1,39}$/).nullable()),
    title: z.string().trim().min(1, "Enter the recommendation").max(200),
    detail: txt(2000),
    kind: z.enum(["recommended", "optional"]),
    priority: z.coerce.number().int().min(1).max(3),
    cost_low: money,
    cost_high: money,
    specialist: txt(200),
    rebate_note: txt(600),
    rebate_source_url: z.preprocess(blank, z.string().trim().max(1000).regex(/^https:\/\//, "The rebate source must be an https:// link").nullable()),
    energy_note: txt(600),
    sort: z.coerce.number().int().min(0).max(10000),
  })
  .refine((d) => d.cost_low == null || d.cost_high == null || d.cost_high >= d.cost_low, { message: "The high end must be at least the low end." })
  .refine((d) => !d.rebate_note || d.rebate_source_url, { message: "Only mention a rebate with a link to the program that verifies it." });

export async function saveRecommendation(assessmentId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(assessmentId).success) return { error: "Unknown assessment." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const f = (k: string) => form.get(k);
  const p = Rec.safeParse({
    area: f("area"), service_category: f("service_category"), title: f("title"), detail: f("detail"), kind: f("kind") || "recommended", priority: f("priority") || 2,
    cost_low: f("cost_low"), cost_high: f("cost_high"), specialist: f("specialist"), rebate_note: f("rebate_note"), rebate_source_url: f("rebate_source_url"),
    energy_note: f("energy_note"), sort: f("sort") || 100,
  });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Check the fields." };
  const d = p.data;
  const row = {
    area: d.area,
    service_category: d.service_category ?? AREA_CATEGORY[d.area] ?? null,
    title: d.title,
    detail: d.detail,
    kind: d.kind,
    priority: d.priority,
    cost_low_cents: d.cost_low == null ? null : Math.round(d.cost_low * 100),
    cost_high_cents: d.cost_high == null ? null : Math.round(d.cost_high * 100),
    specialist: d.specialist,
    rebate_note: d.rebate_note,
    rebate_source_url: d.rebate_note ? d.rebate_source_url : null,
    energy_note: d.energy_note,
    sort: d.sort,
  };
  const recId = String(f("id") ?? "");
  const { error } = recId
    ? await s.supabase.from("assessment_recommendations").update(row).eq("id", recId).eq("assessment_id", assessmentId)
    : await s.supabase.from("assessment_recommendations").insert({ ...row, assessment_id: assessmentId });
  if (error) return { error: error.message };
  refresh(assessmentId);
  return { ok: true };
}

export async function deleteRecommendation(assessmentId: string, recId: string): Promise<JobState> {
  if (!Id.safeParse(assessmentId).success || !Id.safeParse(recId).success) return { error: "Unknown recommendation." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { error } = await s.supabase.from("assessment_recommendations").delete().eq("id", recId).eq("assessment_id", assessmentId);
  if (error) return { error: error.message };
  refresh(assessmentId);
  return { ok: true };
}

/** Publish the report to the customer by private link. Re-sending keeps the same link. */
export async function sendAssessment(id: string, _: JobState): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown assessment." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { data: a } = await s.supabase.from("home_assessments").select("id, status, report_token").eq("id", id).maybeSingle();
  if (!a) return { error: "Unknown assessment." };
  const { count } = await s.supabase.from("assessment_recommendations").select("id", { count: "exact", head: true }).eq("assessment_id", id);
  if (!count) return { error: "Add at least one recommendation before sending." };
  const token = a.report_token ?? randomBytes(24).toString("hex");
  const status = a.status === "draft" || a.status === "archived" ? "sent" : a.status;
  const { error } = await s.supabase.from("home_assessments").update({ status, report_token: token, sent_at: new Date().toISOString(), updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  refresh(id);
  return { ok: true, id: token };
}

export async function setArchived(id: string, archived: boolean): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown assessment." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { data: a } = await s.supabase.from("home_assessments").select("sent_at").eq("id", id).maybeSingle();
  const { error } = await s.supabase.from("home_assessments").update({ status: archived ? "archived" : a?.sent_at ? "sent" : "draft", updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  refresh(id);
  return { ok: true };
}

const usd0 = (c: number) => (c / 100).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/**
 * Turn the recommendations the customer is interested in (or, before a
 * response, all recommended ones) into a draft proposal. Each line is priced
 * at the high end of its range, with the range noted, for staff to refine
 * before sending. Creates the project from the lead if needed.
 */
export async function convertToProposal(id: string, _: JobState): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown assessment." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { data: a } = await s.supabase.from("home_assessments").select("*").eq("id", id).maybeSingle();
  if (!a) return { error: "Unknown assessment." };
  const { data: recRows } = await s.supabase.from("assessment_recommendations").select("*").eq("assessment_id", id).order("priority").order("sort");
  const recs = (recRows ?? []) as { area: string; title: string; detail: string | null; kind: string; priority: number; cost_low_cents: number | null; cost_high_cents: number | null; specialist: string | null; customer_choice: string | null; service_category: string | null }[];
  const responded = recs.some((r) => r.customer_choice);
  const chosen = responded ? recs.filter((r) => r.customer_choice === "interested") : recs.filter((r) => r.kind === "recommended");
  if (!chosen.length) return { error: responded ? "The customer didn't mark any recommendation as interested." : "There are no recommended items to convert." };

  let projectId: string | null = a.project_id;
  const categories = [...new Set(chosen.map((r) => r.service_category ?? AREA_CATEGORY[r.area]).filter(Boolean))] as string[];
  if (!projectId) {
    const { data: l } = a.lead_id ? await s.supabase.from("leads").select("full_name").eq("id", a.lead_id).maybeSingle() : { data: null };
    const { data: p, error } = await s.supabase
      .from("projects")
      .insert({
        owner_id: s.user.id,
        created_by: s.user.id,
        lead_id: a.lead_id,
        channel: "company_managed",
        name: `${l?.full_name ? `${l.full_name}: ` : ""}Home modernization`.slice(0, 120),
        room_type: "whole_home",
        status: "draft",
        property_address: a.property_address,
        service_categories: categories.length ? categories : ["modernization"],
      })
      .select("id")
      .single();
    if (error || !p) return { error: error?.message ?? "Couldn't create the project." };
    projectId = p.id;
  } else if (categories.length) {
    const { data: p } = await s.supabase.from("projects").select("service_categories").eq("id", projectId).maybeSingle();
    await s.supabase.from("projects").update({ service_categories: [...new Set([...((p?.service_categories as string[]) ?? []), ...categories])] }).eq("id", projectId);
  }

  const byArea = new Map<string, ProposalSection>();
  for (const r of chosen) {
    const sec = byArea.get(r.area) ?? { title: AREA_LABEL[r.area] ?? r.area, items: [] };
    const range = r.cost_low_cents != null && r.cost_high_cents != null ? `Assessment range ${usd0(r.cost_low_cents)}–${usd0(r.cost_high_cents)}` : null;
    sec.items.push({
      label: r.title,
      note: [r.detail, range, r.specialist && `Requires: ${r.specialist}`, PRIORITY_LABEL[r.priority]].filter(Boolean).join(" · ").slice(0, 600) || undefined,
      amount_cents: r.cost_high_cents ?? r.cost_low_cents ?? 0,
      optional: r.kind === "optional" && !responded ? true : undefined,
    });
    byArea.set(r.area, sec);
  }
  const content: ProposalContent = {
    intro: `Thank you for letting us assess your home. This proposal covers the improvements you chose from your Home Intelligence Assessment. Prices are confirmed after site verification.`,
    sections: [...byArea.values()],
    show_line_prices: true,
    scope: chosen.map((r) => r.title).join("\n"),
    exclusions: "Work not listed in this proposal.\nRepair of concealed conditions found during the work, priced by written change order before work continues.",
    assumptions: DEFAULT_ASSUMPTIONS,
    payments: DEFAULT_PAYMENTS,
    terms: DEFAULT_TERMS,
    performed_by:
      site.licenseLine ??
      "Electrical, plumbing, HVAC and other regulated work is performed by appropriately licensed and insured professionals, named in writing before work begins. ModelCorp coordinates the project.",
  };
  // Follow the project's contract arrangement (partner contractor or ModelCorp), as the proposal page does.
  const { data: setupData } = await s.supabase.rpc("project_contract_setup", { pid: projectId });
  const setup = (setupData ?? { delivery_model: "partner_gc_prime", prime_contractor_id: null, default_fee_pct: 15 }) as { delivery_model: "partner_gc_prime" | "modelcorp_prime"; prime_contractor_id: string | null; default_fee_pct: number };
  const partner = setup.delivery_model === "partner_gc_prime";
  const r = await saveProposal(projectId!, {
    title: a.title === "Home Intelligence Assessment" ? "Home modernization" : a.title,
    estimate_id: null,
    markup_pct: 0,
    valid_until: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
    content,
    delivery_model: setup.delivery_model,
    contractor_id: partner ? setup.prime_contractor_id : null,
    quote_id: null,
    fee_pct: partner ? Number(setup.default_fee_pct) : null,
    contractor_price_cents: null,
    contractor_approved: false,
  });
  if (!r.ok) return { error: r.error };
  await s.supabase.from("home_assessments").update({ status: "converted", project_id: projectId, proposal_id: r.id, updated_at: new Date().toISOString() }).eq("id", id);
  refresh(id);
  redirect(`/app/projects/${projectId}/proposal`);
}
