"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { DOC_KINDS } from "@/lib/portal/types";
import type { JobState } from "@/app/app/jobsite/actions";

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
  revalidatePath(`/app/projects/${projectId}/progress`);
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app");
  revalidatePath("/app/documents");
}

/* ───────────── Timeline ───────────── */

export async function saveMilestone(projectId: string, id: string | null, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase } = await getSessionProfile();
  const title = text(form, "title", 160);
  if (!title) return { error: "Name the milestone." };
  const status = String(form.get("status") ?? "upcoming");
  const row = {
    project_id: projectId,
    title,
    description: text(form, "description", 2000) || null,
    status: ["upcoming", "in_progress", "done", "delayed"].includes(status) ? status : "upcoming",
    planned_on: date(form, "planned_on"),
    visible_to_customer: form.get("visible_to_customer") === "on",
    ...(id ? {} : { sort: Number(form.get("sort") ?? 0) || 0 }),
  };
  const { error } = id ? await supabase.from("project_milestones").update(row).eq("id", id) : await supabase.from("project_milestones").insert(row);
  if (error) return fail(error, "Could not save the milestone.");
  refresh(projectId);
  return { ok: true };
}

export async function addStandardMilestones(projectId: string, titles: string[]): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const rows = titles.slice(0, 20).map((title, i) => ({ project_id: projectId, title: title.slice(0, 160), sort: (i + 1) * 10 }));
  const { error } = await supabase.from("project_milestones").insert(rows);
  if (error) return fail(error, "Could not add the milestones.");
  refresh(projectId);
  return { ok: true };
}

export async function setMilestoneStatus(projectId: string, id: string, status: string): Promise<JobState> {
  if (!["upcoming", "in_progress", "done", "delayed"].includes(status)) return { error: "Unknown status." };
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("project_milestones").update({ status }).eq("id", id);
  if (error) return fail(error, "Could not update the milestone.");
  refresh(projectId);
  return { ok: true };
}

export async function deleteMilestone(projectId: string, id: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("project_milestones").delete().eq("id", id);
  if (error) return fail(error, "Could not delete the milestone.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Updates ───────────── */

export async function saveUpdate(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase } = await getSessionProfile();
  const title = text(form, "title", 160);
  if (!title) return { error: "Give the update a title." };
  const { error } = await supabase.from("project_updates").insert({
    project_id: projectId,
    title,
    body: text(form, "body", 5000) || null,
    photo_paths: paths(form),
    visible_to_customer: form.get("visible_to_customer") === "on",
  });
  if (error) return fail(error, "Could not post the update.");
  refresh(projectId);
  return { ok: true };
}

export async function setUpdateVisibility(projectId: string, id: string, visible: boolean): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("project_updates").update({ visible_to_customer: visible }).eq("id", id);
  if (error) return fail(error, "Could not change the update.");
  refresh(projectId);
  return { ok: true };
}

export async function deleteUpdate(projectId: string, id: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("project_updates").delete().eq("id", id);
  if (error) return fail(error, "Could not delete the update.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Design approval ───────────── */

export async function requestDesignApproval(projectId: string, versionId: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("request_design_approval", { p_version: versionId });
  if (error) return fail(error, "Could not send the design.");
  refresh(projectId);
  return { ok: true };
}

export async function decideDesign(projectId: string, versionId: string, approve: boolean, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("decide_design", { p_version: versionId, p_approve: approve, p_signer_name: text(form, "signer_name", 120), p_note: text(form, "note", 3000) || null });
  if (error) return fail(error, "Could not record your decision.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Walkthrough ───────────── */

export async function addWalkthroughItem(projectId: string, staff: boolean, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase } = await getSessionProfile();
  const title = text(form, "title", 200);
  const detail = text(form, "detail", 2000) || null;
  const photos = paths(form);
  const { error } = staff
    ? await supabase.from("walkthrough_items").insert({ project_id: projectId, title, detail, photo_paths: photos })
    : await supabase.rpc("customer_add_walkthrough_item", { p_project: projectId, p_title: title, p_detail: detail, p_photos: photos });
  if (error) return fail(error, "Could not add the item.");
  refresh(projectId);
  return { ok: true };
}

export async function markWalkthroughFixed(projectId: string, id: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("walkthrough_items").update({ status: "fixed", staff_note: text(form, "staff_note", 2000) || null }).eq("id", id);
  if (error) return fail(error, "Could not update the item.");
  refresh(projectId);
  return { ok: true };
}

export async function deleteWalkthroughItem(projectId: string, id: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("walkthrough_items").delete().eq("id", id);
  if (error) return fail(error, "Could not delete the item.");
  refresh(projectId);
  return { ok: true };
}

export async function reviewWalkthroughItem(projectId: string, id: string, accept: boolean, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("customer_review_walkthrough_item", { p_item: id, p_accept: accept, p_note: text(form, "note", 500) || null });
  if (error) return fail(error, "Could not save that.");
  refresh(projectId);
  return { ok: true };
}

export async function signoffWalkthrough(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const r = Number(form.get("rating"));
  const { error } = await supabase.rpc("customer_signoff_walkthrough", { p_project: projectId, p_signer_name: text(form, "signer_name", 120), p_note: text(form, "note", 2000) || null, p_rating: r >= 1 && r <= 5 ? r : null });
  if (error) return fail(error, "Could not sign off.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Warranty ───────────── */

export async function openWarranty(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.rpc("customer_open_warranty", { p_project: projectId, p_title: text(form, "title", 200), p_description: text(form, "description", 4000), p_photos: paths(form) });
  if (error) return fail(error, "Could not send the request.");
  refresh(projectId);
  return { ok: true };
}

export async function updateWarranty(projectId: string, id: string, _: JobState, form: FormData): Promise<JobState> {
  const status = String(form.get("status") ?? "");
  if (!["submitted", "reviewing", "scheduled", "resolved", "declined"].includes(status)) return { error: "Pick a status." };
  const { supabase } = await getSessionProfile();
  const { error } = await supabase
    .from("warranty_requests")
    .update({ status, scheduled_on: date(form, "scheduled_on"), staff_note: text(form, "staff_note", 3000) || null })
    .eq("id", id);
  if (error) return fail(error, "Could not update the request.");
  refresh(projectId);
  return { ok: true };
}

/* ───────────── Documents ───────────── */

const VIS = ["internal", "customer", "contractors", "everyone"];

export async function saveDocuments(projectId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(projectId).success) return { error: "Invalid project." };
  const { supabase } = await getSessionProfile();
  const files = paths(form, "files").filter((p) => p.startsWith(`${projectId}/docs/`) && !p.includes(".."));
  if (!files.length) return { error: "Upload at least one file." };
  const kind = String(form.get("kind") ?? "other");
  const visibility = String(form.get("visibility") ?? "internal");
  const title = text(form, "title", 200);
  const rows = files.map((p) => ({
    project_id: projectId,
    kind: (DOC_KINDS as readonly string[]).includes(kind) ? kind : "other",
    storage_path: p,
    title: title && files.length === 1 ? title : null,
    visibility: VIS.includes(visibility) ? visibility : "internal",
  }));
  const { error } = await supabase.from("documents").insert(rows);
  if (error) return fail(error, "Could not save the documents.");
  refresh(projectId);
  return { ok: true };
}

export async function setDocumentVisibility(projectId: string, id: string, visibility: string): Promise<JobState> {
  if (!VIS.includes(visibility)) return { error: "Unknown visibility." };
  const { supabase } = await getSessionProfile();
  const { error } = await supabase.from("documents").update({ visibility }).eq("id", id);
  if (error) return fail(error, "Could not change who can see it.");
  refresh(projectId);
  return { ok: true };
}

export async function deleteDocument(projectId: string, id: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { data, error } = await supabase.from("documents").delete().eq("id", id).select("storage_path").maybeSingle();
  if (error) return fail(error, "Could not delete the document.");
  if (data?.storage_path) await supabase.storage.from("project-media").remove([data.storage_path]);
  refresh(projectId);
  return { ok: true };
}
