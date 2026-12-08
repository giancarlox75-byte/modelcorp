"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { TRADES, isFinanceRole } from "@/lib/finance/types";

export type ActionState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

const optText = (max: number) => z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().trim().max(max).nullable());

const ContractorInput = z.object({
  business_name: z.string().trim().min(1, "Enter the company name").max(160),
  contact_name: optText(120),
  email: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().trim().email("Enter a valid email").max(200).nullable()),
  phone: optText(40),
  trades: z.array(z.enum(TRADES)).max(TRADES.length),
  is_general_contractor: z.boolean(),
  status: z.enum(["pending", "verified", "rejected", "suspended"]),
  notes: optText(4000),
  license_number: optText(80),
  license_state: optText(40),
  insurance_carrier: optText(120),
  insurance_expires_on: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? null : v ?? null), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a valid date").nullable()),
  address: optText(300),
  service_areas: z.array(z.string().trim().min(1).max(80)).max(30),
});

function parse(form: FormData) {
  return ContractorInput.safeParse({
    business_name: form.get("business_name"),
    contact_name: form.get("contact_name"),
    email: form.get("email"),
    phone: form.get("phone"),
    trades: form.getAll("trades"),
    is_general_contractor: form.get("is_general_contractor") === "on",
    status: form.get("status") ?? "pending",
    notes: form.get("notes"),
    license_number: form.get("license_number"),
    license_state: form.get("license_state"),
    insurance_carrier: form.get("insurance_carrier"),
    insurance_expires_on: form.get("insurance_expires_on"),
    address: form.get("address"),
    service_areas: String(form.get("service_areas") ?? "").split(",").map((x) => x.trim()).filter(Boolean),
  });
}

function fail(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const i of err.issues) fieldErrors[String(i.path[0])] ??= i.message;
  return { error: "Please check the highlighted fields.", fieldErrors };
}

async function admin() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!isFinanceRole(profile?.role)) return { error: "Only the owner or an administrator can edit contractors." } as const;
  return { supabase, user } as const;
}

export async function saveContractor(contractorId: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  if (contractorId && !z.string().uuid().safeParse(contractorId).success) return { error: "Unknown contractor." };
  const a = await admin();
  if ("error" in a) return { error: a.error };
  const parsed = parse(form);
  if (!parsed.success) return fail(parsed.error);
  const d = parsed.data;
  if (d.status === "verified" && d.is_general_contractor && !d.license_number) return { error: "Add the license number before marking a general contractor verified.", fieldErrors: { license_number: "Required to verify" } };
  const { notes, ...rest } = d;
  const row = {
    ...rest,
    // General contractors cover general remodeling by definition.
    trades: d.is_general_contractor && !d.trades.includes("general") ? ["general", ...d.trades] : d.trades,
  };
  const verifiedPatch = d.status === "verified" ? { verified_at: new Date().toISOString(), verified_by: a.user.id } : {};

  if (contractorId) {
    const { data: prev } = await a.supabase.from("contractors").select("status").eq("id", contractorId).maybeSingle();
    if (!prev) return { error: "That contractor no longer exists." };
    const { error } = await a.supabase
      .from("contractors")
      .update({ ...row, ...(prev.status !== "verified" ? verifiedPatch : {}) })
      .eq("id", contractorId);
    if (error) return { error: error.message };
    await a.supabase.from("contractor_notes").upsert({ contractor_id: contractorId, body: notes ?? "", updated_by: a.user.id, updated_at: new Date().toISOString() });
  } else {
    // A new record starts pending: verification needs reviewed documents first.
    const { data: created, error } = await a.supabase.from("contractors").insert({ ...row, status: "pending", created_by: a.user.id }).select("id").single();
    if (error || !created) return { error: error?.message ?? "Could not add the contractor." };
    if (notes) await a.supabase.from("contractor_notes").upsert({ contractor_id: created.id, body: notes, updated_by: a.user.id });
  }
  revalidatePath(`/app/contractors/${contractorId ?? ""}`);
  revalidatePath("/app/contractors");
  return { ok: true };
}
