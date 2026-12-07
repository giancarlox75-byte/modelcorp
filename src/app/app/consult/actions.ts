"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { BriefSchema } from "@/lib/consult/brief";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const STAFF = ["owner", "admin", "consultant"];
const uuid = z.string().uuid();
const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().trim().max(max).nullable());
const optEmail = z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().trim().email("Enter a valid email").max(200).nullable());

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!STAFF.includes(profile?.role ?? "")) return { error: "Consultations are for the Model Corp. team." } as const;
  return { supabase, user, profile } as const;
}

function fail(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { error: "Please check the highlighted fields.", fieldErrors };
}

const Customer = z.object({
  full_name: z.string().trim().min(1, "Enter the customer's name").max(160),
  phone: optText(40),
  email: optEmail,
  address_line1: optText(200),
  city: optText(120),
  region: optText(60),
  postal_code: optText(20),
  source: optText(60),
});
type CustomerInput = z.infer<typeof Customer>;

const customerFields = (form: FormData) => ({
  full_name: form.get("full_name"),
  phone: form.get("phone"),
  email: form.get("email"),
  address_line1: form.get("address_line1"),
  city: form.get("city"),
  region: form.get("region"),
  postal_code: form.get("postal_code"),
  source: form.get("source"),
});

const address = (c: Pick<CustomerInput, "address_line1" | "city" | "region" | "postal_code">) =>
  [c.address_line1, [c.city, [c.region, c.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ") || null;

const ROOM = z.enum(["bathroom", "kitchen", "living_room", "bedroom", "basement"]);
const ROOM_NAME: Record<string, string> = { bathroom: "bathroom", kitchen: "kitchen", living_room: "living room", bedroom: "bedroom", basement: "basement" };
const lastName = (full: string) => full.trim().split(/\s+/).slice(-1)[0];

/**
 * Start a consultation now, in the home. Creates (or reuses) the customer
 * record, a project for the room and an in-progress consultation.
 */
export async function startConsultation(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { supabase, user } = s;

  const room = ROOM.safeParse(form.get("room_type"));
  if (!room.success) return { error: "Choose the room.", fieldErrors: { room_type: "Choose the room" } };
  const leadIdRaw = form.get("lead_id");
  let lead: { id: string; full_name: string; city: string | null } & Partial<CustomerInput>;

  if (typeof leadIdRaw === "string" && leadIdRaw) {
    if (!uuid.safeParse(leadIdRaw).success) return { error: "Unknown customer." };
    const { data } = await supabase.from("leads").select("id, full_name, address_line1, city, region, postal_code").eq("id", leadIdRaw).maybeSingle();
    if (!data) return { error: "That customer record no longer exists." };
    lead = data;
  } else {
    const c = Customer.safeParse(customerFields(form));
    if (!c.success) return fail(c.error);
    const { data, error } = await supabase
      .from("leads")
      .insert({ ...c.data, source: c.data.source ?? "in_home", status: "consult_scheduled", assigned_to: user.id, created_by: user.id })
      .select("id, full_name, address_line1, city, region, postal_code")
      .single();
    if (error || !data) return { error: error?.message ?? "Couldn't save the customer." };
    lead = data;
  }

  const name = `${lastName(lead.full_name)} ${ROOM_NAME[room.data]}`;
  const { data: project, error: pErr } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      created_by: user.id,
      lead_id: lead.id,
      channel: "company_managed",
      name: name.charAt(0).toUpperCase() + name.slice(1),
      room_type: room.data,
      status: "draft",
      property_address: address(lead as CustomerInput),
    })
    .select("id")
    .single();
  if (pErr || !project) return { error: pErr?.message ?? "Couldn't create the project." };

  const now = new Date().toISOString();
  const { data: appt, error: aErr } = await supabase
    .from("appointments")
    .insert({ lead_id: lead.id, project_id: project.id, consultant_id: user.id, kind: "consultation", status: "in_progress", starts_at: now, started_at: now, location: lead.city, created_by: user.id })
    .select("id")
    .single();
  if (aErr || !appt) return { error: aErr?.message ?? "Couldn't start the consultation." };

  revalidatePath("/app/consult");
  revalidatePath("/app");
  redirect(`/app/consult/${appt.id}`);
}

/** Book a consultation for later. */
export async function scheduleConsultation(_: ActionState, form: FormData): Promise<ActionState> {
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { supabase, user } = s;
  const c = Customer.safeParse(customerFields(form));
  if (!c.success) return fail(c.error);
  const date = String(form.get("date") ?? "");
  const time = String(form.get("time") ?? "");
  const tz = Number(form.get("tz_offset") ?? 0); // minutes, from the browser
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a date.", fieldErrors: { date: "Choose a date" } };
  if (!/^\d{2}:\d{2}$/.test(time)) return { error: "Choose a time.", fieldErrors: { time: "Choose a time" } };
  if (!Number.isFinite(tz) || Math.abs(tz) > 14 * 60) return { error: "Invalid time zone." };
  // Interpret the date/time in the consultant's local zone.
  const startsAt = new Date(new Date(`${date}T${time}:00Z`).getTime() + tz * 60_000);
  if (Number.isNaN(startsAt.getTime())) return { error: "Invalid date or time." };

  const { data: lead, error } = await supabase
    .from("leads")
    .insert({ ...c.data, source: c.data.source ?? "phone", status: "consult_scheduled", assigned_to: user.id, created_by: user.id })
    .select("id")
    .single();
  if (error || !lead) return { error: error?.message ?? "Couldn't save the customer." };
  const { error: aErr } = await supabase.from("appointments").insert({
    lead_id: lead.id,
    consultant_id: user.id,
    kind: "consultation",
    status: "scheduled",
    starts_at: startsAt.toISOString(),
    ends_at: new Date(startsAt.getTime() + 90 * 60_000).toISOString(),
    location: address(c.data),
    notes: optText(2000).parse(form.get("notes")),
    created_by: user.id,
  });
  if (aErr) return { error: aErr.message };
  revalidatePath("/app/consult");
  revalidatePath("/app");
  return { ok: true };
}

/** Begin a consultation that was booked earlier. Creates the project if needed. */
export async function beginScheduled(appointmentId: string, roomType: string): Promise<ActionState> {
  if (!uuid.safeParse(appointmentId).success) return { error: "Unknown appointment." };
  const room = ROOM.safeParse(roomType);
  if (!room.success) return { error: "Choose the room." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { supabase, user } = s;
  const { data: appt } = await supabase.from("appointments").select("id, project_id, lead_id, status, leads(full_name, address_line1, city, region, postal_code)").eq("id", appointmentId).maybeSingle();
  if (!appt) return { error: "Appointment not found." };
  if (appt.status === "completed" || appt.status === "cancelled") return { error: "This consultation is already closed." };

  let projectId = appt.project_id as string | null;
  if (!projectId) {
    const l = (Array.isArray(appt.leads) ? appt.leads[0] : appt.leads) as (CustomerInput & { full_name: string }) | null;
    const name = `${lastName(l?.full_name ?? "New")} ${ROOM_NAME[room.data]}`;
    const { data: p, error } = await supabase
      .from("projects")
      .insert({ owner_id: user.id, created_by: user.id, lead_id: appt.lead_id, channel: "company_managed", name: name.charAt(0).toUpperCase() + name.slice(1), room_type: room.data, status: "draft", property_address: l ? address(l) : null })
      .select("id")
      .single();
    if (error || !p) return { error: error?.message ?? "Couldn't create the project." };
    projectId = p.id;
  }
  const { error } = await supabase
    .from("appointments")
    .update({ project_id: projectId, status: "in_progress", started_at: new Date().toISOString(), consultant_id: user.id })
    .eq("id", appointmentId);
  if (error) return { error: error.message };
  revalidatePath("/app/consult");
  redirect(`/app/consult/${appointmentId}`);
}

export async function updateCustomer(leadId: string, _: ActionState, form: FormData): Promise<ActionState> {
  if (!uuid.safeParse(leadId).success) return { error: "Unknown customer." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const c = Customer.safeParse(customerFields(form));
  if (!c.success) return fail(c.error);
  const { source: _source, ...rest } = c.data;
  const { error } = await s.supabase.from("leads").update(rest).eq("id", leadId);
  if (error) return { error: error.message };
  // Keep the address on the customer's projects in step.
  await s.supabase.from("projects").update({ property_address: address(c.data) }).eq("lead_id", leadId);
  revalidatePath("/app/consult", "layout");
  return { ok: true };
}

const BudgetNum = z.preprocess((v) => (v === "" || v == null ? null : Number(String(v).replace(/[$,\s]/g, ""))), z.number().int().nonnegative().max(10_000_000).nullable());

export async function saveBrief(projectId: string, brief: unknown, budgetMin: unknown, budgetMax: unknown): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success) return { error: "Unknown project." };
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." };
  const b = BriefSchema.safeParse(brief);
  if (!b.success) return { error: "Some brief answers weren't valid. Please re-check them." };
  const min = BudgetNum.safeParse(budgetMin);
  const max = BudgetNum.safeParse(budgetMax);
  if (!min.success || !max.success) return { error: "Budget must be a whole dollar amount.", fieldErrors: { budget: "Use whole dollars" } };
  if (min.data != null && max.data != null && min.data > max.data) return { error: "The low end of the budget is above the high end.", fieldErrors: { budget: "Low is above high" } };
  // RLS limits this to people with access to the project.
  const { error } = await supabase
    .from("projects")
    .update({ brief: b.data, budget_min: min.data, budget_max: max.data, updated_at: new Date().toISOString() })
    .eq("id", projectId);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true };
}

const Dim = z.object({ feet: z.number().int().min(0).max(60), inches: z.number().min(0).max(11.99) });

/**
 * Measurements taken on site by staff are recorded as "verified".
 * Each save adds a row; the newest verified value wins in every view.
 */
export async function saveSiteMeasurements(projectId: string, dims: Record<string, { feet: number; inches: number } | null>): Promise<ActionState> {
  if (!uuid.safeParse(projectId).success) return { error: "Unknown project." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const rows: { project_id: string; label: string; value_m: number; source: "verified"; recorded_by: string }[] = [];
  const LIMITS: Record<string, [number, number]> = { room_width: [0.6, 15], room_depth: [0.6, 15], ceiling_height: [1.8, 6] };
  for (const [label, v] of Object.entries(dims)) {
    if (!(label in LIMITS) || v == null) continue;
    const d = Dim.safeParse(v);
    if (!d.success) return { error: "Use whole feet and 0–11 inches." };
    const m = Math.round((d.data.feet * 12 + d.data.inches) * 0.0254 * 10000) / 10000;
    const [lo, hi] = LIMITS[label];
    if (m < lo || m > hi) return { error: `${label === "ceiling_height" ? "Ceiling height" : label === "room_width" ? "Width" : "Length"} looks off. Please re-measure.`, fieldErrors: { [label]: "Out of range" } };
    rows.push({ project_id: projectId, label, value_m: m, source: "verified", recorded_by: s.user.id });
  }
  if (!rows.length) return { error: "Enter at least one measurement." };
  const { error } = await s.supabase.from("measurements").insert(rows);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true };
}

export async function completeConsultation(appointmentId: string, outcome: string): Promise<ActionState> {
  if (!uuid.safeParse(appointmentId).success) return { error: "Unknown consultation." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const o = optText(4000).safeParse(outcome);
  if (!o.success) return { error: "Notes are too long." };
  const { data: appt } = await s.supabase.from("appointments").select("id, lead_id, project_id, status").eq("id", appointmentId).maybeSingle();
  if (!appt) return { error: "Consultation not found." };
  const { error } = await s.supabase.from("appointments").update({ status: "completed", completed_at: new Date().toISOString(), outcome: o.data }).eq("id", appointmentId);
  if (error) return { error: error.message };
  if (appt.lead_id) await s.supabase.from("leads").update({ status: "consult_done" }).eq("id", appt.lead_id).in("status", ["new", "contacted", "consult_scheduled"]);
  if (appt.project_id) await s.supabase.from("projects").update({ status: "designing", updated_at: new Date().toISOString() }).eq("id", appt.project_id).eq("status", "draft");
  revalidatePath("/app/consult", "layout");
  revalidatePath("/app");
  return { ok: true };
}

export async function cancelAppointment(appointmentId: string, status: "cancelled" | "no_show"): Promise<ActionState> {
  if (!uuid.safeParse(appointmentId).success) return { error: "Unknown appointment." };
  if (status !== "cancelled" && status !== "no_show") return { error: "Invalid status." };
  const s = await staff();
  if ("error" in s) return { error: s.error };
  const { error } = await s.supabase.from("appointments").update({ status }).eq("id", appointmentId).eq("status", "scheduled");
  if (error) return { error: error.message };
  revalidatePath("/app/consult");
  revalidatePath("/app");
  return { ok: true };
}
