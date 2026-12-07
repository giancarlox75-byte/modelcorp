"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type FormState = { error?: string; fieldErrors?: Record<string, string> } | undefined;

const num = z.preprocess((v) => (v === "" || v == null ? undefined : Number(v)), z.number().nonnegative().optional());

const ProjectInput = z.object({
  name: z.string().trim().min(1, "Give the project a name").max(120),
  room_type: z.enum(["bathroom", "kitchen", "living_room", "bedroom", "basement"]),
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

  const parsed = ProjectInput.safeParse(Object.fromEntries(form));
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
