"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { JobState } from "@/app/app/jobsite/actions";

/** The homeowner marks recommendations as interested / not now, with an optional comment. */
export async function respondToAssessment(token: string, _: JobState, form: FormData): Promise<JobState> {
  if (!/^[a-f0-9]{48}$/.test(token)) return { error: "This link isn't valid." };
  const ids = form
    .getAll("interested")
    .map(String)
    .filter((v) => /^[0-9a-f-]{36}$/i.test(v))
    .slice(0, 200);
  const comment = String(form.get("comment") ?? "").slice(0, 2000);
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_assessment", { p_token: token, p_interested: ids, p_comment: comment });
  if (error) return { error: error.code === "22023" ? error.message : "Something went wrong. Please try again." };
  revalidatePath(`/a/${token}`);
  return { ok: true };
}
