"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { site } from "@/lib/site";

export type BookState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const str = (f: FormData, k: string, max = 300) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim().slice(0, max) : "";
};

const FIELD_FOR: [RegExp, string][] = [
  [/name/i, "full_name"],
  [/phone number or email/i, "phone"],
  [/email/i, "email"],
  [/phone/i, "phone"],
  [/agree/i, "consent"],
];

/**
 * Public booking form. Runs as the visitor (no account needed) and calls the
 * locked-down submit_lead() database function, which validates and inserts.
 */
export async function bookConsultation(_: BookState, form: FormData): Promise<BookState> {
  // Bots: a hidden field people never fill, and a minimum time on the page.
  if (str(form, "company_website")) return { ok: true };
  const started = Number(str(form, "t", 20));
  if (Number.isFinite(started) && started > 0 && Date.now() - started < 2500) return { ok: true };

  if (!integrations.supabase()) {
    return { error: site.phone ? `Online booking isn't connected yet. Please call ${site.phone}.` : "Online booking isn't connected yet." };
  }

  const full_name = str(form, "full_name", 160);
  const phone = str(form, "phone", 40);
  const email = str(form, "email", 200);
  const fieldErrors: Record<string, string> = {};
  if (full_name.length < 2) fieldErrors.full_name = "Enter your name";
  if (!phone && !email) fieldErrors.phone = "Enter a phone number or email";
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fieldErrors.email = "Check your email";
  if (phone && !/^\D*(\d\D*){7,15}$/.test(phone)) fieldErrors.phone = "Check your phone number";
  if (form.get("consent") !== "on") fieldErrors.consent = "Please agree so we can reach you";
  if (Object.keys(fieldErrors).length) return { error: "Please check the highlighted fields.", fieldErrors };

  const inquiry = str(form, "inquiry", 20) || "remodel";
  const features = form.getAll("features").filter((v): v is string => typeof v === "string").slice(0, 12);
  // Service categories follow from what was asked for; staff can adjust them later.
  const cats = new Set<string>();
  if (inquiry === "remodel") cats.add("remodeling");
  if (inquiry === "assessment") cats.add("modernization");
  if (inquiry === "smartliving") {
    cats.add("smart_home");
    if (features.includes("security")) cats.add("security");
    if (features.includes("energy")) cats.add("energy");
    if (features.includes("climate")) cats.add("hvac");
  }
  const smart_home =
    inquiry === "smartliving" || inquiry === "assessment"
      ? {
          features,
          existing: str(form, "existing", 1000),
          ecosystem: str(form, "ecosystem", 30),
          package: str(form, "package", 40),
          home_age: str(form, "home_age", 20),
        }
      : {};

  const h = await headers();
  const p = {
    full_name,
    phone,
    email,
    address_line1: str(form, "address_line1", 200),
    city: str(form, "city", 120),
    postal_code: str(form, "postal_code", 20),
    room_type: str(form, "room_type", 30),
    timeline: str(form, "timeline", 20),
    budget_range: str(form, "budget_range", 20),
    financing_interest: str(form, "financing_interest", 10),
    message: str(form, "message", 4000),
    inquiry,
    service_categories: [...cats],
    smart_home,
    consent: true,
    utm_source: str(form, "utm_source", 120),
    utm_medium: str(form, "utm_medium", 120),
    utm_campaign: str(form, "utm_campaign", 200),
    utm_term: str(form, "utm_term", 200),
    utm_content: str(form, "utm_content", 200),
    gclid: str(form, "gclid", 300),
    fbclid: str(form, "fbclid", 300),
    landing_path: str(form, "landing_path", 300) || "/book",
    referrer: str(form, "referrer", 500) || (h.get("referer") ?? "").slice(0, 500),
  };

  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_lead", { p });
  if (error) {
    // Validation messages from submit_lead are written for visitors.
    if (error.code === "22023") {
      const field = FIELD_FOR.find(([re]) => re.test(error.message))?.[1];
      return { error: error.message, fieldErrors: field ? { [field]: error.message } : undefined };
    }
    console.error("submit_lead failed", error.code, error.message);
    return { error: site.phone ? `Something went wrong on our side. Please try again or call ${site.phone}.` : "Something went wrong on our side. Please try again in a moment." };
  }
  return { ok: true };
}
