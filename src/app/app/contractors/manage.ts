"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole, TRADES } from "@/lib/finance/types";
import type { JobState } from "@/app/app/jobsite/actions";

const Id = z.string().uuid();
const USER_CODES = new Set(["22023", "42501", "P0002"]);
const fail = (e: { code?: string; message?: string } | null, fallback: string): JobState => ({ error: e && USER_CODES.has(e.code ?? "") ? e.message : fallback });
const text = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const date = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};
const firstPath = (f: FormData, k: string) =>
  String(f.get(k) ?? "")
    .split("\n")
    .map((s) => s.trim())
    .find(Boolean) ?? null;
export type InviteState = { ok?: boolean; error?: string; link?: string } | undefined;
const KINDS = ["license", "insurance", "bond", "workers_comp", "w9", "other"];

async function finance() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." } as const;
  if (!isFinanceRole(profile?.role)) return { error: "Only the owner or an administrator can do this." } as const;
  return { supabase, user } as const;
}

function refresh(contractorId: string) {
  revalidatePath(`/app/contractors/${contractorId}`);
  revalidatePath("/app/contractors");
}

/* ───────────── Staff ───────────── */

export async function setContractorStatus(contractorId: string, status: "pending" | "verified" | "rejected" | "suspended"): Promise<JobState> {
  if (!Id.safeParse(contractorId).success) return { error: "Unknown contractor." };
  const a = await finance();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("contractors").update({ status }).eq("id", contractorId);
  if (error) return fail(error, "Could not change the status.");
  refresh(contractorId);
  return { ok: true };
}

/** Staff add a credential (with its document) for a contractor. */
export async function addCredential(contractorId: string, _: JobState, form: FormData): Promise<JobState> {
  if (!Id.safeParse(contractorId).success) return { error: "Unknown contractor." };
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return { error: "Your session ended. Sign in again." };
  const staffAdd = isFinanceRole(profile?.role);
  const kind = String(form.get("kind") ?? "");
  if (!KINDS.includes(kind)) return { error: "Pick the document type." };
  const path = firstPath(form, "file");
  if (path && (path.includes("..") || path.length > 300)) return { error: "Invalid file." };
  // Contractors upload into their own folder; staff into the contractor's.
  if (path && !staffAdd && !path.startsWith(`${user.id}/`)) return { error: "Invalid file." };
  const { error } = await supabase.from("contractor_credentials").insert({
    contractor_id: contractorId,
    kind,
    number: text(form, "number", 80) || null,
    issuer: text(form, "issuer", 160) || null,
    expires_on: date(form, "expires_on"),
    storage_path: path,
  });
  if (error) return fail(error, "Could not save the document.");
  refresh(contractorId);
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function reviewCredential(contractorId: string, credentialId: string, accept: boolean, _: JobState, form: FormData): Promise<JobState> {
  const a = await finance();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase
    .from("contractor_credentials")
    .update({ reviewed: accept, review_note: text(form, "note", 1000) || null })
    .eq("id", credentialId)
    .eq("contractor_id", contractorId);
  if (error) return fail(error, "Could not save the review.");
  refresh(contractorId);
  return { ok: true };
}

export async function deleteCredential(contractorId: string, credentialId: string): Promise<JobState> {
  const { supabase } = await getSessionProfile();
  const { data, error } = await supabase.from("contractor_credentials").delete().eq("id", credentialId).eq("contractor_id", contractorId).select("storage_path").maybeSingle();
  if (error) return fail(error, "Could not delete the document.");
  if (data?.storage_path) await supabase.storage.from("contractor-docs").remove([data.storage_path]);
  refresh(contractorId);
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function saveContractorNotes(contractorId: string, _: JobState, form: FormData): Promise<JobState> {
  const a = await finance();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("contractor_notes").upsert({ contractor_id: contractorId, body: text(form, "body", 8000), updated_by: a.user.id, updated_at: new Date().toISOString() });
  if (error) return fail(error, "Could not save the notes.");
  refresh(contractorId);
  return { ok: true };
}

/** An invitation link for a contractor record (or a new company). */
export async function createInvite(contractorId: string | null, _: JobState, form: FormData): Promise<InviteState> {
  const a = await finance();
  if ("error" in a) return { error: a.error };
  const business = text(form, "business_name", 160);
  const email = text(form, "email", 200);
  if (!contractorId && !business) return { error: "Enter the company name." };
  const { data, error } = await a.supabase
    .from("contractor_invites")
    .insert({ contractor_id: contractorId, business_name: contractorId ? null : business, email: email || null })
    .select("token")
    .single();
  if (error || !data) return { error: fail(error, "Could not create the invitation.")?.error };
  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || (h.get("origin") ?? `https://${h.get("host")}`);
  if (contractorId) refresh(contractorId);
  revalidatePath("/app/contractors");
  return { ok: true, link: `${origin.replace(/\/$/, "")}/join/${data.token}` };
}

export async function revokeInvite(contractorId: string | null, inviteId: string): Promise<JobState> {
  const a = await finance();
  if ("error" in a) return { error: a.error };
  const { error } = await a.supabase.from("contractor_invites").delete().eq("id", inviteId).is("accepted_at", null);
  if (error) return fail(error, "Could not revoke it.");
  if (contractorId) refresh(contractorId);
  return { ok: true };
}

/* ───────────── Contractor (self) ───────────── */

/** A contractor signed up without an invitation: create its company record (pending review). */
export async function applyAsContractor(_: JobState, form: FormData): Promise<JobState> {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user || profile?.role !== "contractor") return { error: "Sign in with a contractor account." };
  const name = text(form, "business_name", 160);
  if (!name) return { error: "Enter your company name." };
  const trades = form.getAll("trades").map(String).filter((t) => (TRADES as readonly string[]).includes(t));
  const { error } = await supabase.from("contractors").insert({
    profile_id: user.id,
    business_name: name,
    contact_name: text(form, "contact_name", 120) || profile.full_name || null,
    phone: text(form, "phone", 40) || null,
    email: text(form, "email", 200) || user.email || null,
    address: text(form, "address", 300) || null,
    trades,
    is_general_contractor: trades.includes("general"),
    license_number: text(form, "license_number", 80) || null,
    license_state: text(form, "license_state", 40) || null,
    insurance_carrier: text(form, "insurance_carrier", 120) || null,
    insurance_expires_on: date(form, "insurance_expires_on"),
    service_areas: text(form, "service_areas", 1000).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30),
  });
  if (error) return fail(error, error.code === "23505" ? "Your login already has a company record." : "Could not save your application.");
  revalidatePath("/app");
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function updateMyContractor(_: JobState, form: FormData): Promise<JobState> {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Sign in again." };
  const trades = form.getAll("trades").map(String).filter((t) => (TRADES as readonly string[]).includes(t));
  const patch: Record<string, unknown> = {
    contact_name: text(form, "contact_name", 120) || null,
    phone: text(form, "phone", 40) || null,
    email: text(form, "email", 200) || null,
    address: text(form, "address", 300) || null,
    trades,
    service_areas: text(form, "service_areas", 1000).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30),
  };
  // License and insurance fields are only sent while they're editable (before verification).
  if (form.has("license_number")) {
    patch.license_number = text(form, "license_number", 80) || null;
    patch.license_state = text(form, "license_state", 40) || null;
    patch.insurance_carrier = text(form, "insurance_carrier", 120) || null;
    patch.insurance_expires_on = date(form, "insurance_expires_on");
    patch.is_general_contractor = trades.includes("general");
  }
  const { error } = await supabase.from("contractors").update(patch).eq("profile_id", user.id);
  if (error) return fail(error, "Could not save your profile.");
  revalidatePath("/app/profile");
  return { ok: true };
}

export async function acceptInvite(token: string): Promise<JobState> {
  const { supabase, user } = await getSessionProfile();
  if (!user) return { error: "Sign in first." };
  const { error } = await supabase.rpc("claim_contractor_invite", { p_token: token });
  if (error) return fail(error, "Could not accept the invitation.");
  revalidatePath("/app");
  return { ok: true };
}
