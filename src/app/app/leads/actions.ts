"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type LeadActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const STAFF = ["owner", "admin", "consultant"];
const uuid = z.string().uuid();
const LEAD_STATUSES = ["new", "contacted", "consult_scheduled", "consult_done", "proposal_sent", "won", "lost"] as const;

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
