"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type PublicProposalState = { ok?: boolean; error?: string } | undefined;

const TOKEN = /^[a-f0-9]{64}$/;
// A signature is an SVG path drawn on the pad: moves, lines and numbers only.
const SIGNATURE = /^M[\d.\s,MLml-]+$/;

async function client() {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || h.get("x-real-ip") || null;
  return { supabase: await createClient(), ip, ua: h.get("user-agent") };
}

export async function signProposal(token: string, _: PublicProposalState, form: FormData): Promise<PublicProposalState> {
  if (!TOKEN.test(token)) return { error: "This proposal link isn't valid." };
  const signature = String(form.get("signature") ?? "");
  if (!SIGNATURE.test(signature) || signature.length < 10) return { error: "Please sign in the box." };
  const { supabase, ip, ua } = await client();
  const { error } = await supabase.rpc("sign_proposal", {
    p_token: token,
    p_name: String(form.get("name") ?? ""),
    p_email: String(form.get("email") ?? ""),
    p_signature: signature,
    p_agree: form.get("agree") === "on",
    p_ip: ip,
    p_user_agent: ua,
  });
  if (error) return { error: error.code === "22023" ? error.message : "We couldn't record your signature. Please try again, or contact us." };
  revalidatePath(`/p/${token}`);
  return { ok: true };
}

export async function declineProposal(token: string, _: PublicProposalState, form: FormData): Promise<PublicProposalState> {
  if (!TOKEN.test(token)) return { error: "This proposal link isn't valid." };
  const { supabase } = await client();
  const { error } = await supabase.rpc("decline_proposal", { p_token: token, p_reason: String(form.get("reason") ?? "") });
  if (error) return { error: error.code === "22023" ? error.message : "Something went wrong. Please try again." };
  revalidatePath(`/p/${token}`);
  return { ok: true };
}

export async function requestProposalChanges(token: string, _: PublicProposalState, form: FormData): Promise<PublicProposalState> {
  if (!TOKEN.test(token)) return { error: "This proposal link isn't valid." };
  const note = String(form.get("note") ?? "").trim();
  if (note.length < 3) return { error: "Tell us what you'd like changed." };
  const { supabase } = await client();
  const { error } = await supabase.rpc("request_proposal_changes", { p_token: token, p_note: note.slice(0, 4000) });
  if (error) return { error: error.code === "22023" ? error.message : "Something went wrong. Please try again." };
  revalidatePath(`/p/${token}`);
  return { ok: true };
}
