"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import type { JobState } from "@/app/app/jobsite/actions";
import { EVENT_KINDS } from "@/lib/calendar";

const STAFF = ["owner", "admin", "consultant"];
const Id = z.string().uuid();
const USER_CODES = new Set(["22023", "42501", "P0002", "23514"]);

export type Conflict = { kind: string; id: string; title: string; starts_at: string; ends_at: string; who: string };
export type EventState = { ok?: boolean; error?: string; conflicts?: Conflict[] } | undefined;

const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const optId = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return Id.safeParse(v).success ? v : null;
};

/** "2026-03-04T09:30" typed in the browser's timezone → ISO, using the browser's offset (minutes, as getTimezoneOffset gives it). */
function localToIso(v: string, offset: number) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(v);
  if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)) + offset * 60_000;
  return new Date(utc).toISOString();
}

async function staff() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!STAFF.includes(profile?.role ?? "")) return { error: "Only the Model Corp. team can schedule events." } as const;
  return { supabase, user } as const;
}

export async function saveEvent(id: string | null, _: EventState, form: FormData): Promise<EventState> {
  if (id && !Id.safeParse(id).success) return { error: "Unknown event." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  const kind = String(form.get("kind") ?? "");
  if (!(EVENT_KINDS as readonly string[]).includes(kind)) return { error: "Pick the event type." };
  const offset = Number(form.get("tz_offset") ?? 0) || 0;
  const allDay = form.get("all_day") === "on";
  const date = String(form.get("date") ?? "");
  let starts: string | null;
  let ends: string | null;
  if (allDay) {
    starts = localToIso(date, offset);
    const endDate = String(form.get("end_date") ?? "") || date;
    const e = localToIso(endDate, offset);
    ends = e ? new Date(new Date(e).getTime() + 864e5 - 60_000).toISOString() : null;
  } else {
    starts = localToIso(`${date}T${form.get("start_time") || "09:00"}`, offset);
    ends = localToIso(`${date}T${form.get("end_time") || "10:00"}`, offset);
  }
  if (!starts || !ends) return { error: "Enter a date and time." };
  if (ends < starts) return { error: "The end is before the start." };

  const assigned = optId(form, "assigned_to");
  const contractor = optId(form, "contractor_id");
  if (form.get("force") !== "1" && (assigned || contractor)) {
    const { data: hits } = await a.supabase.rpc("calendar_conflicts", { p_start: starts, p_end: ends, p_staff: assigned, p_contractor: contractor, p_exclude: id });
    if (hits && hits.length) return { conflicts: hits as Conflict[] };
  }
  const row = {
    kind,
    title: text(form, "title", 200) || null,
    project_id: optId(form, "project_id"),
    assigned_to: assigned,
    contractor_id: contractor,
    starts_at: starts,
    ends_at: ends,
    all_day: allDay,
    location: text(form, "location", 300) || null,
    notes: text(form, "notes", 2000) || null,
    visible_to_customer: form.get("visible_to_customer") === "on",
  };
  const { error } = id
    ? await a.supabase.from("appointments").update(row).eq("id", id)
    : await a.supabase.from("appointments").insert({ ...row, status: "scheduled", consultant_id: kind === "consultation" ? assigned : null, created_by: a.user.id });
  if (error) return { error: USER_CODES.has(error.code ?? "") ? error.message : "Could not save the event." };
  revalidatePath("/app/calendar");
  revalidatePath("/app");
  return { ok: true };
}

export async function setEventStatus(id: string, status: "scheduled" | "completed" | "cancelled"): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown event." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("appointments").update({ status, ...(status === "completed" ? { completed_at: new Date().toISOString() } : {}) }).eq("id", id);
  if (error) return { error: "Could not update the event." };
  revalidatePath("/app/calendar");
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown event." };
  const a = await staff();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("appointments").delete().eq("id", id);
  if (error) return { error: "Could not delete the event. Cancel it instead." };
  revalidatePath("/app/calendar");
  return { ok: true };
}

/** Days a contractor can't work. Staff pick the contractor; a contractor marks their own. */
export async function addUnavailability(_: JobState, form: FormData): Promise<JobState> {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Sign in again." };
  let contractorId = optId(form, "contractor_id");
  if (profile?.role === "contractor") {
    const { data } = await supabase.rpc("my_contractor_id");
    contractorId = (data as string | null) ?? null;
  } else if (!STAFF.includes(profile?.role ?? "")) return { error: "Not allowed." };
  if (!contractorId) return { error: "Pick the contractor." };
  const from = String(form.get("starts_on") ?? "");
  const to = String(form.get("ends_on") ?? "") || from;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) return { error: "Enter the dates." };
  if (to < from) return { error: "The last day is before the first." };
  const { error } = await supabase.from("contractor_unavailability").insert({ contractor_id: contractorId, starts_on: from, ends_on: to, note: text(form, "note", 300) || null });
  if (error) return { error: "Could not save the days off." };
  revalidatePath("/app/calendar");
  return { ok: true };
}

export async function deleteUnavailability(id: string): Promise<JobState> {
  if (!Id.safeParse(id).success) return { error: "Unknown entry." };
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("contractor_unavailability").delete().eq("id", id);
  if (error) return { error: "Could not remove it." };
  revalidatePath("/app/calendar");
  return { ok: true };
}
