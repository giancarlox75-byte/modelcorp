"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { DesignSceneSchema } from "@/lib/design/schema";
import { estimateFromScene } from "@/lib/estimate/scene";
import type { DesignScene } from "@/lib/design/types";

export type SaveVersionResult = { ok: true; version: { id: string; name: string; created_at: string } } | { ok: false; error: string };
export type SaveEstimateResult = { ok: true; estimate: { id: string; total_cents: number; created_at: string } } | { ok: false; error: string };

const Id = z.string().uuid();

export async function saveDesignVersion(projectId: string, name: string, scene: unknown): Promise<SaveVersionResult> {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { ok: false, error: "Your session expired. Sign in again to save." };
  if (!Id.safeParse(projectId).success) return { ok: false, error: "Invalid project." };
  const n = z.string().trim().min(1).max(80).safeParse(name);
  if (!n.success) return { ok: false, error: "Give the version a name (up to 80 characters)." };
  const parsed = DesignSceneSchema.safeParse(scene);
  if (!parsed.success) return { ok: false, error: `The design couldn't be validated: ${parsed.error.issues[0]?.path.join(".")} ${parsed.error.issues[0]?.message}` };

  // RLS limits inserts to projects the user can access.
  const { data, error } = await supabase
    .from("design_versions")
    .insert({ project_id: projectId, name: n.data, scene: parsed.data, created_by: user.id })
    .select("id, name, created_at")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "Could not save the design." };

  await supabase.from("projects").update({ status: "designing", updated_at: new Date().toISOString() }).eq("id", projectId).eq("status", "draft");
  await supabase.from("projects").update({ updated_at: new Date().toISOString() }).eq("id", projectId);
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app");
  return { ok: true, version: data };
}

/** Prices a saved version on the server, from the stored scene (never from client totals). */
export async function saveEstimate(projectId: string, versionId: string): Promise<SaveEstimateResult> {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { ok: false, error: "Your session expired. Sign in again to save." };
  if (!Id.safeParse(projectId).success || !Id.safeParse(versionId).success) return { ok: false, error: "Invalid request." };

  const { data: version } = await supabase.from("design_versions").select("id, scene").eq("id", versionId).eq("project_id", projectId).single();
  if (!version) return { ok: false, error: "Design version not found." };
  const parsed = DesignSceneSchema.safeParse(version.scene);
  if (!parsed.success) return { ok: false, error: "The saved design is invalid." };

  const est = estimateFromScene(parsed.data as DesignScene);
  const { data, error } = await supabase
    .from("estimates")
    .insert({
      project_id: projectId,
      version_id: versionId,
      tier: null,
      line_items: { lines: est.lines, takeoff: est.takeoff, contingency: est.contingency, low: est.low, high: est.high, rateBasis: est.rateBasis },
      subtotal_cents: est.subtotal * 100,
      total_cents: est.total * 100,
      status: "preliminary",
    })
    .select("id, total_cents, created_at")
    .single();
  if (error || !data) return { ok: false, error: error?.message ?? "Could not save the estimate." };
  revalidatePath(`/app/projects/${projectId}`);
  revalidatePath("/app");
  return { ok: true, estimate: data };
}
