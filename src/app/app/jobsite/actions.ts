"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { toCents } from "@/lib/jobsite/types";

export type JobState = { ok?: boolean; error?: string; id?: string } | undefined;

const Id = z.string().uuid();
const USER_CODES = new Set(["22023", "42501", "P0002"]);
const fail = (e: { code?: string; message?: string } | null, fallback: string): JobState => ({ error: e && USER_CODES.has(e.code ?? "") ? e.message : fallback });
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const paths = (f: FormData, k = "photos") =>
  String(f.get(k) ?? "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
const date = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

function refresh(projectId: string) {
  revalidatePath(`/app/jobs/${projectId}`);
  revalidatePath(`/app/projects/${projectId}/jobsite`);
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app/jobs");
  revalidatePath("/app");
}

/* ───────────── Tasks ───────────── */

export async function saveTask(projectId: string, taskId: string | null, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase } = await getSessionProfile();
  const title = text(form, "title", 200);
  if (!title) return { error: "Give the task a title." };
  const contractor = String(form.get("contractor_id") ?? "");
  const row = {
    project_id: projectId,
    title,
    description: text(form, "description", 4000) || null,
    contractor_id: Id.safeParse(contractor).success ? contractor : null,
    priority: ["low", "normal", "high", "urgent"].includes(String(form.get("priority"))) ? String(form.get("priority")) : "normal",
    start_on: date(form, "start_on"),
    due_on: date(form, "due_on"),
  };
  if (row.start_on && row.due_on && row.due_on < row.start_on) return { error: "The due date is before the start date." };
  const { data, error } = taskId ? await supabase.from("project_tasks").update(row).eq("id", taskId).select("id").single() : await supabase.from("project_tasks").insert(row).select("id").single();
  if (error || !data) return fail(error, "Could not save the task.");
  refresh(projectId);
  return { ok: true, id: data.id };
}

export async function deleteTask(projectId: string, taskId: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("project_tasks").delete().eq("id", taskId);
  if (error) return fail(error, "Could not delete the task.");
  refresh(projectId);
  return { ok: true };
}

export async function updateMyTask(projectId: string, taskId: string, status: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const p = paths(form);
  const { error } = await supabase.rpc("contractor_update_task", { p_task: taskId, p_status: status, p_note: text(form, "note", 4000) || null, p_photos: p.length ? p : null });
  if (error) return fail(error, "Could not update the task.");
  refresh(projectId);
  return { ok: true };
}

export async function reviewTask(projectId: string, taskId: string, approve: boolean, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("review_task", { p_task: taskId, p_approve: approve, p_note: text(form, "note", 2000) || null });
  if (error) return fail(error, "Could not save the review.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Daily reports ───────────── */

export async function saveReport(projectId: string, reportId: string | null, submit: boolean, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Sign in again." };
  const { data: cid } = await supabase.rpc("my_contractor_id");
  const wc = String(form.get("workers_count") ?? "").trim();
  const row = {
    project_id: projectId,
    contractor_id: (cid as string | null) ?? null,
    report_date: date(form, "report_date") ?? new Date().toISOString().slice(0, 10),
    workers_count: wc === "" ? null : Math.max(0, Math.min(500, Math.round(Number(wc)) || 0)),
    workers: text(form, "workers", 1000) || null,
    work_completed: text(form, "work_completed", 6000) || null,
    materials_used: text(form, "materials_used", 3000) || null,
    materials_delivered: text(form, "materials_delivered", 3000) || null,
    problems: text(form, "problems", 3000) || null,
    delays: text(form, "delays", 3000) || null,
    safety: text(form, "safety", 3000) || null,
    notes: text(form, "notes", 3000) || null,
    weather: text(form, "weather", 200) || null,
    photo_paths: paths(form),
  };
  const res = reportId ? await supabase.from("daily_reports").update(row).eq("id", reportId).select("id").single() : await supabase.from("daily_reports").insert(row).select("id").single();
  if (res.error || !res.data) {
    if (res.error?.code === "23505") return { error: "You already have a report for that date. Open it from the list to edit it." };
    return fail(res.error, "Could not save the report.");
  }
  if (submit) {
    const { error } = await supabase.rpc("submit_daily_report", { p_report: res.data.id });
    if (error) return { ...fail(error, "Saved as a draft, but could not submit."), id: res.data.id };
  }
  refresh(projectId);
  return { ok: true, id: res.data.id };
}

export async function deleteReport(projectId: string, reportId: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("daily_reports").delete().eq("id", reportId).eq("status", "draft");
  if (error) return fail(error, "Could not delete the draft.");
  refresh(projectId);
  return { ok: true };
}

export async function markReportReviewed(projectId: string, reportId: string): Promise<JobState> {
  const { supabase, user } = await getSessionProfile();
  const { error } = await supabase.from("daily_reports").update({ reviewed_at: new Date().toISOString(), reviewed_by: user?.id }).eq("id", reportId);
  if (error) return fail(error, "Could not update.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Change orders ───────────── */

export async function submitChangeOrder(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const days = Math.round(Number(String(form.get("schedule_days") ?? "0")) || 0);
  const { data, error } = await supabase.rpc("submit_change_order", {
    p_project: projectId,
    p_title: text(form, "title", 200),
    p_description: text(form, "description", 6000),
    p_reason: text(form, "reason", 3000) || null,
    p_labor_cents: toCents(form.get("labor")) ?? 0,
    p_material_cents: toCents(form.get("material")) ?? 0,
    p_schedule_days: Math.max(-365, Math.min(365, days)),
    p_photos: paths(form),
  });
  if (error) return fail(error, "Could not submit the change order.");
  refresh(projectId);
  return { ok: true, id: (data as { id: string } | null)?.id };
}

export async function withdrawChangeOrder(projectId: string, id: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("withdraw_change_order", { p_id: id });
  if (error) return fail(error, "Could not withdraw.");
  refresh(projectId);
  return { ok: true };
}

export async function decideChangeOrder(projectId: string, id: string, decision: "review" | "approve" | "reject", _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const price = toCents(form.get("customer_price"));
  if (decision === "approve" && price === null) return { error: "Enter the price to the customer (0 if there is no charge)." };
  const { error } = await supabase.rpc("decide_change_order", {
    p_id: id,
    p_decision: decision,
    p_customer_price_cents: price,
    p_needs_customer: form.get("needs_customer") === "on",
    p_note: text(form, "note", 2000) || null,
  });
  if (error) return fail(error, "Could not save the decision.");
  refresh(projectId);
  revalidatePath(`/app/projects/${projectId}/financials`);
  revalidatePath(`/app/projects/${projectId}/changes`);
  return { ok: true };
}

export async function customerDecideChangeOrder(projectId: string, id: string, approve: boolean, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("customer_decide_change_order", { p_id: id, p_approve: approve, p_signer_name: text(form, "signer", 200), p_note: text(form, "note", 2000) || null });
  if (error) return fail(error, "Could not record your decision.");
  revalidatePath(`/app/projects/${projectId}/changes`);
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true };
}

/* ───────────── Contractor invoices ───────────── */

export async function submitInvoice(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const amount = toCents(form.get("amount"));
  if (!amount) return { error: "Enter the invoice amount." };
  const { error } = await supabase.rpc("submit_contractor_invoice", {
    p_project: projectId,
    p_number: text(form, "invoice_number", 60) || null,
    p_description: text(form, "description", 3000),
    p_amount_cents: amount,
    p_due_on: date(form, "due_on"),
    p_files: paths(form, "files"),
  });
  if (error) return fail(error, "Could not submit the invoice.");
  refresh(projectId);
  return { ok: true };
}

export async function decideInvoice(projectId: string, id: string, decision: "approve" | "reject" | "paid" | "void", _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const method = String(form.get("method") ?? "");
  const { error } = await supabase.rpc("decide_contractor_invoice", {
    p_id: id,
    p_decision: decision,
    p_note: text(form, "note", 2000) || null,
    p_paid_on: date(form, "paid_on"),
    p_method: ["check", "ach", "wire", "card", "cash", "financing", "other"].includes(method) ? method : null,
    p_reference: text(form, "reference", 100) || null,
  });
  if (error) return fail(error, "Could not save the decision.");
  refresh(projectId);
  revalidatePath(`/app/projects/${projectId}/financials`);
  return { ok: true };
}

/* ───────────── Notifications ───────────── */

export async function markNotificationsRead(ids?: string[]): Promise<void> {
  const { supabase } = await getSessionProfile();
  await supabase.rpc("mark_notifications_read", { p_ids: ids && ids.length ? ids : null });
  revalidatePath("/app", "layout");
}
