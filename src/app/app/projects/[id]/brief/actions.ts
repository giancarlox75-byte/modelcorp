"use server";

import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { generateBrief, projectSnapshot, type ProjectBrief } from "@/lib/ai/project-brief";
import { AIRequestError, NotConfiguredError } from "@/lib/ai/errors";

export type BriefState = { brief?: ProjectBrief; at?: string; error?: string; notConfigured?: boolean } | undefined;

/** Staff only. Reads the project and returns AI-written text; changes nothing. */
export async function runProjectBrief(projectId: string, _: BriefState): Promise<BriefState> {
  if (!z.string().uuid().safeParse(projectId).success) return { error: "Unknown project." };
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Sign in again." };
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) return { error: "Staff only." };
  const snapshot = await projectSnapshot(supabase, projectId, isFinanceRole(profile?.role));
  if (!snapshot) return { error: "Project not found." };
  try {
    const r = await generateBrief(snapshot);
    await supabase.from("ai_usage").insert({ user_id: user.id, project_id: projectId, provider: "anthropic", model: r.model, operation: "project_brief", input_tokens: r.usage.input, output_tokens: r.usage.output });
    return { brief: r.brief, at: new Date().toISOString() };
  } catch (e) {
    if (e instanceof NotConfiguredError) return { notConfigured: true, error: "AI isn't set up yet: add ANTHROPIC_API_KEY to the environment." };
    if (e instanceof AIRequestError) return { error: e.message };
    return { error: "Could not write the brief. Try again." };
  }
}
