"use server";

import { getSessionProfile } from "@/lib/supabase/server";
import type { JobState } from "@/app/app/jobsite/actions";

const str = (f: FormData, k: string, max = 300) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};

/**
 * Signed-in customer asks for SmartLiving, remodeling or an assessment. Goes
 * through submit_lead(), which links the lead to the customer's account and
 * only accepts photos from their own inquiries/ folder.
 */
export async function requestService(_: JobState, form: FormData): Promise<JobState> {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." };
  if (form.get("consent") !== "on") return { error: "Please agree so we can contact you about this request." };
  const inquiry = ["smartliving", "remodel", "assessment", "general"].includes(str(form, "inquiry")) ? str(form, "inquiry") : "general";
  const categories = form.getAll("service_categories").map(String).filter((c) => /^[a-z][a-z0-9_]{1,39}$/.test(c)).slice(0, 12);
  const features = form.getAll("features").map(String).slice(0, 12);
  const photos = str(form, "photos", 20000)
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 12);
  const details = [str(form, "message", 3000), str(form, "panel_notes", 1000) && `Control panel: ${str(form, "panel_notes", 1000)}`].filter(Boolean).join("\n\n");
  const p = {
    full_name: (profile?.full_name || user.email || "Customer").slice(0, 160),
    email: user.email ?? "",
    phone: str(form, "phone", 40) || (profile as { phone?: string | null } | null)?.phone || "",
    address_line1: str(form, "address_line1", 200),
    city: str(form, "city", 120),
    postal_code: str(form, "postal_code", 20),
    room_type: str(form, "room_type", 30),
    timeline: str(form, "timeline", 20),
    budget_range: str(form, "budget_range", 20),
    message: details,
    consent: true,
    inquiry,
    service_categories: categories.length ? categories : inquiry === "smartliving" ? ["smart_home"] : inquiry === "remodel" ? ["remodeling"] : inquiry === "assessment" ? ["modernization"] : ["other"],
    smart_home: {
      features,
      existing: str(form, "existing", 1000),
      ecosystem: str(form, "ecosystem", 30),
      package: str(form, "package", 40),
      home_age: str(form, "home_age", 20),
    },
    photo_paths: photos,
    landing_path: "/app/request",
  };
  const { error } = await supabase.rpc("submit_lead", { p });
  if (error) return { error: error.code === "22023" ? error.message : "Something went wrong sending your request. Please try again." };
  return { ok: true };
}
