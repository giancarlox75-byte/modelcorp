"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";

export type SettingsState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const Profile = z.object({
  full_name: z.string().trim().min(1, "Enter your name").max(120),
  phone: z
    .string()
    .trim()
    .max(32)
    .refine((v) => v === "" || /^[+()\-.\s\d]{7,}$/.test(v), "Enter a valid phone number"),
  company_name: z.string().trim().max(160).optional(),
});

export async function updateProfile(_: SettingsState, form: FormData): Promise<SettingsState> {
  const { supabase, user } = await getSessionProfile();
  if (!user) redirect("/login");
  const parsed = Profile.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  const { full_name, phone, company_name } = parsed.data;
  const { error } = await supabase
    .from("profiles")
    .update({ full_name, phone: phone || null, company_name: company_name || null, updated_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/app", "layout");
  return { ok: true };
}
