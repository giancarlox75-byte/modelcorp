"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { PROJECT_STATUSES } from "@/lib/projects/types";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

const num = z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().nonnegative().optional());

const ProjectInput = z.object({
  name: z.string().trim().min(1, "Give the project a name").max(120),
  room_type: z.enum(["bathroom", "kitchen", "living_room", "bedroom", "basement", "whole_home"]),
  service_categories: z.array(z.string().regex(/^[a-z][a-z0-9_]{1,39}$/)).max(12).default(["remodeling"]),
  budget_min: num,
  budget_max: num,
  description: z.string().trim().max(4000).optional(),
  width_ft: num,
  width_in: num,
  depth_ft: num,
  depth_in: num,
  height_ft: num,
  height_in: num,
});

const toMeters = (ft?: number, inch?: number) => {
  if (ft == null && inch == null) return null;
  const m = ((ft ?? 0) * 12 + (inch ?? 0)) * 0.0254;
  return m > 0 ? Math.round(m * 10000) / 10000 : null;
};

export async function createProject(_: FormState, form: FormData): Promise<FormState> {
  const { supabase, user } = await getSessionProfile();
  if (!user) redirect("/login");

  const parsed = ProjectInput.safeParse({ ...Object.fromEntries(form), service_categories: form.getAll("service_categories").map(String) });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] = issue.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  const d = parsed.data;
  if (d.budget_min && d.budget_max && d.budget_min > d.budget_max) {
    return { error: "Minimum budget is higher than maximum.", fieldErrors: { budget_min: "Must be ≤ maximum" } };
  }

  const { data: project, error } = await supabase
    .from("projects")
    .insert({
      owner_id: user.id,
      created_by: user.id,
      name: d.name,
      room_type: d.room_type,
      service_categories: d.service_categories.length ? d.service_categories : ["remodeling"],
      budget_min: d.budget_min ?? null,
      budget_max: d.budget_max ?? null,
      description: d.description || null,
      status: "draft",
    })
    .select("id")
    .single();
  if (error || !project) return { error: error?.message ?? "Could not create the project." };

  const measurements = [
    { label: "room_width", value_m: toMeters(d.width_ft, d.width_in) },
    { label: "room_depth", value_m: toMeters(d.depth_ft, d.depth_in) },
    { label: "ceiling_height", value_m: toMeters(d.height_ft, d.height_in) },
  ]
    .filter((m) => m.value_m != null)
    .map((m) => ({ ...m, project_id: project.id, source: "manual" as const, recorded_by: user.id }));
  if (measurements.length) {
    const { error: mErr } = await supabase.from("measurements").insert(measurements);
    if (mErr) return { error: `Project created, but measurements failed to save: ${mErr.message}` };
  }

  revalidatePath("/app");
  redirect(`/app/projects/${project.id}`);
}

export async function saveMeasurement(projectId: string, label: string, feet: number, inches: number) {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Not signed in" };
  const value_m = toMeters(feet, inches);
  if (!value_m) return { error: "Enter a measurement greater than zero." };
  const { error } = await supabase.from("measurements").insert({ project_id: projectId, label, value_m, source: "manual", recorded_by: user.id });
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true };
}

export async function recordPhoto(projectId: string, storagePath: string, kind: "existing" | "inspiration") {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Not signed in" };
  if (!storagePath.startsWith(`${projectId}/`)) return { error: "Invalid path" };
  const { data, error } = await supabase
    .from("photos")
    .insert({ project_id: projectId, storage_path: storagePath, kind, uploaded_by: user.id })
    .select("id")
    .single();
  if (error) return { error: error.message };
  await supabase.from("projects").update({ updated_at: new Date().toISOString() }).eq("id", projectId);
  revalidatePath(`/app/projects/${projectId}`);
  return { id: data.id };
}

export async function deletePhoto(projectId: string, photoId: string) {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Not signed in" };
  const { data: photo } = await supabase.from("photos").select("storage_path").eq("id", photoId).eq("project_id", projectId).single();
  if (!photo) return { error: "Photo not found" };
  await supabase.storage.from("project-media").remove([photo.storage_path]);
  const { error } = await supabase.from("photos").delete().eq("id", photoId);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  return { ok: true };
}

/** Staff: status, project manager, dates and budget. */
export async function updateProjectDetails(projectId: string, _: { ok?: boolean; error?: string } | undefined, form: FormData): Promise<{ ok?: boolean; error?: string }> {
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) return { error: "Only Model Corp. staff can edit project details." };
  const status = String(form.get("status") ?? "");
  if (!PROJECT_STATUSES.includes(status)) return { error: "Choose a status." };
  const d = (k: string) => {
    const v = String(form.get(k) ?? "");
    return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  };
  const dollars = (k: string) => {
    const v = String(form.get(k) ?? "").replace(/[$,\s]/g, "");
    if (!v) return null;
    const n = Math.round(Number(v));
    return Number.isFinite(n) && n >= 0 && n < 100_000_000 ? n : NaN;
  };
  const manager = String(form.get("manager_id") ?? "");
  const row = {
    status,
    manager_id: /^[0-9a-f-]{36}$/i.test(manager) ? manager : null,
    start_on: d("start_on"),
    target_end_on: d("target_end_on"),
    completed_on: d("completed_on"),
    budget_min: dollars("budget_min"),
    budget_max: dollars("budget_max"),
    property_address: String(form.get("property_address") ?? "").trim().slice(0, 300) || null,
    updated_at: new Date().toISOString(),
    ...(form.has("service_categories") || form.get("categories_shown") === "1"
      ? { service_categories: form.getAll("service_categories").map(String).filter((c) => /^[a-z][a-z0-9_]{1,39}$/.test(c)).slice(0, 12) }
      : {}),
  };
  if (Number.isNaN(row.budget_min) || Number.isNaN(row.budget_max)) return { error: "Enter the budget in dollars." };
  if (row.budget_min != null && row.budget_max != null && row.budget_max < row.budget_min) return { error: "The budget maximum is below the minimum." };
  if (row.start_on && row.target_end_on && row.target_end_on < row.start_on) return { error: "The target completion is before the start date." };
  const { error } = await supabase.from("projects").update(row).eq("id", projectId);
  if (error) return { error: error.message };
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app/projects");
  revalidatePath("/app");
  return { ok: true };
}
