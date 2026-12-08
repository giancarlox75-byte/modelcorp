"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type LeadActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const STAFF = ["owner", "admin", "consultant"];
const uuid = z.string().uuid();
import { LEAD_STATUSES } from "@/lib/leads/status";

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!STAFF.includes(profile?.role ?? "")) return { error: "Leads are for the Model Corp. team." } as const;
  return { supabase, user } as const;
}

/** Change a lead's status, owner or internal notes. */
export async function updateLead(leadId: string, _: LeadActionState, form: FormData): Promise<LeadActionState> {
  if (!uuid.safeParse(leadId).success) return { error: "Unknown lead." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const status = z.enum(LEAD_STATUSES).safeParse(form.get("status"));
  if (!status.success) return { error: "Choose a status." };
  const notesRaw = form.get("notes");
  const notes = typeof notesRaw === "string" ? notesRaw.trim().slice(0, 4000) || null : null;
  const assignedRaw = form.get("assigned_to");
  const assigned_to = typeof assignedRaw === "string" && assignedRaw ? (uuid.safeParse(assignedRaw).success ? assignedRaw : undefined) : null;
  if (assigned_to === undefined) return { error: "Unknown team member." };
  const { error } = await s.supabase.from("leads").update({ status: status.data, notes, assigned_to }).eq("id", leadId);
  if (error) return { error: error.message };
  revalidatePath("/app/leads");
  return { ok: true };
}

/** Book an in-home consultation for an existing lead. */
export async function scheduleLeadConsultation(leadId: string, _: LeadActionState, form: FormData): Promise<LeadActionState> {
  if (!uuid.safeParse(leadId).success) return { error: "Unknown lead." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  const tz = Number(form.get("tz_offset") ?? 0);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a date.", fieldErrors: { date: "Choose a date" } };
  if (!/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a time.", fieldErrors: { time: "Choose a time" } };
  if (!Number.isFinite(tz) || Math.abs(tz) > 14 * 60) return { error: "Invalid time zone." };
  const startsAt = new Date(new Date(`${date}T${time}:00Z`).getTime() + tz * 60_000);
  if (Number.isNaN(startsAt.getTime())) return { error: "Invalid date or time." };
  if (startsAt.getTime() < Date.now() - 60 * 60_000) return { error: "That time has already passed.", fieldErrors: { date: "In the past" } };

  const { data: lead } = await s.supabase.from("leads").select("id, address_line1, city, region, postal_code").eq("id", leadId).maybeSingle();
  if (!lead) return { error: "That lead no longer exists." };
  const location = [lead.address_line1, [lead.city, [lead.region, lead.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ") || null;
  const notesRaw = form.get("notes");
  const { error } = await s.supabase.from("appointments").insert({
    lead_id: leadId,
    consultant_id: s.user.id,
    kind: "consultation",
    status: "scheduled",
    starts_at: startsAt.toISOString(),
    ends_at: new Date(startsAt.getTime() + 90 * 60_000).toISOString(),
    location,
    notes: typeof notesRaw === "string" ? notesRaw.trim().slice(0, 2000) || null : null,
    created_by: s.user.id,
  });
  if (error) return { error: error.message };
  await s.supabase.from("leads").update({ status: "consult_scheduled", assigned_to: s.user.id }).eq("id", leadId).in("status", ["new", "contacted"]);
  revalidatePath("/app/leads");
  revalidatePath("/app/consult");
  revalidatePath("/app");
  return { ok: true };
}

const opt = (f: FormData, k: string, max: number) => {
  const v = String(f.get(k) ?? "").trim().slice(0, max);
  return v || null;
};

/** Add a customer or prospect by hand (phone call, referral, walk-in). */
export async function createLead(_: LeadActionState, form: FormData): Promise<LeadActionState & { id?: string }> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const full_name = opt(form, "full_name", 160);
  if (!full_name) return { error: "Enter the customer's name.", fieldErrors: { full_name: "Required" } };
  const email = opt(form, "email", 200);
  if (email && !z.string().email().safeParse(email).success) return { error: "Enter a valid email.", fieldErrors: { email: "Invalid" } };
  const source = String(form.get("source") ?? "phone");
  const { data, error } = await s.supabase
    .from("leads")
    .insert({
      full_name,
      email,
      phone: opt(form, "phone", 40),
      address_line1: opt(form, "address_line1", 200),
      city: opt(form, "city", 100),
      region: opt(form, "region", 60),
      postal_code: opt(form, "postal_code", 20),
      source: ["phone", "referral", "in_home", "website", "other"].includes(source) ? source : "other",
      notes: opt(form, "notes", 4000),
      status: "new",
      assigned_to: s.user.id,
      created_by: s.user.id,
    })
    .select("id")
    .single();
  if (error || !data) return { error: error?.message ?? "Could not add the customer." };
  const inquiry = opt(form, "inquiry", 5000);
  if (inquiry) await s.supabase.from("crm_interactions").insert({ lead_id: data.id, kind: "inquiry", direction: "inbound", summary: inquiry });
  revalidatePath("/app/leads");
  return { ok: true, id: data.id };
}

/** Edit contact details and property address. */
export async function updateLeadContact(leadId: string, _: LeadActionState, form: FormData): Promise<LeadActionState> {
  if (!uuid.safeParse(leadId).success) return { error: "Unknown customer." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const full_name = opt(form, "full_name", 160);
  if (!full_name) return { error: "Enter the customer's name." };
  const email = opt(form, "email", 200);
  if (email && !z.string().email().safeParse(email).success) return { error: "Enter a valid email." };
  const { error } = await s.supabase
    .from("leads")
    .update({ full_name, email, phone: opt(form, "phone", 40), address_line1: opt(form, "address_line1", 200), city: opt(form, "city", 100), region: opt(form, "region", 60), postal_code: opt(form, "postal_code", 20) })
    .eq("id", leadId);
  if (error) return { error: error.message };
  revalidatePath(`/app/leads/${leadId}`);
  revalidatePath("/app/leads");
  return { ok: true };
}

const KINDS = ["call", "email", "text", "meeting", "site_visit", "inquiry", "note"] as const;

/** Log a call, email, meeting or note on the customer's history. */
export async function logInteraction(leadId: string, _: LeadActionState, form: FormData): Promise<LeadActionState> {
  if (!uuid.safeParse(leadId).success) return { error: "Unknown customer." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const kind = z.enum(KINDS).safeParse(form.get("kind"));
  if (!kind.success) return { error: "Choose the type." };
  const summary = opt(form, "summary", 5000);
  if (!summary) return { error: "Write what happened." };
  const dir = String(form.get("direction") ?? "");
  const when = String(form.get("occurred_at") ?? "");
  const tz = Number(form.get("tz_offset") ?? 0);
  const occurred = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(when) && Number.isFinite(tz) ? new Date(new Date(`${when}:00Z`).getTime() + tz * 60_000) : new Date();
  const follow = String(form.get("follow_up_on") ?? "");
  const { data: lead } = await s.supabase.from("leads").select("customer_id, status").eq("id", leadId).maybeSingle();
  if (!lead) return { error: "That customer no longer exists." };
  const { error } = await s.supabase.from("crm_interactions").insert({
    lead_id: leadId,
    customer_id: lead.customer_id,
    kind: kind.data,
    direction: dir === "inbound" || dir === "outbound" ? dir : null,
    summary,
    occurred_at: Number.isNaN(occurred.getTime()) ? new Date().toISOString() : occurred.toISOString(),
    follow_up_on: /^\d{4}-\d{2}-\d{2}$/.test(follow) ? follow : null,
  });
  if (error) return { error: error.message };
  // First outbound contact moves a new lead along.
  if (lead.status === "new" && kind.data !== "note" && dir === "outbound") await s.supabase.from("leads").update({ status: "contacted" }).eq("id", leadId);
  revalidatePath(`/app/leads/${leadId}`);
  revalidatePath("/app/leads");
  return { ok: true };
}

export async function deleteInteraction(leadId: string, id: string): Promise<LeadActionState> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { error } = await s.supabase.from("crm_interactions").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath(`/app/leads/${leadId}`);
  return { ok: true };
}
