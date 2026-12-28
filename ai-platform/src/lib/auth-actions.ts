"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getPlan } from "@/config/plans";
import { getSupabase } from "@/lib/supabase";

export type AuthState = { sent?: string; error?: string } | undefined;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function origin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  return (await headers()).get("origin") ?? "";
}

/** One email link both creates an account and signs in, so there is no password to choose or reset. */
async function sendLink(form: FormData, create: boolean): Promise<AuthState> {
  const supabase = await getSupabase();
  if (!supabase) return { error: "Accounts aren't open yet, so nothing was sent or saved." };
  const email = String(form.get("email") ?? "").trim();
  if (!EMAIL.test(email) || email.length > 254) return { error: "Check your email address. It should look like name@example.com." };

  const plan = getPlan(String(form.get("plan") ?? ""))?.id ?? "starter";
  const billing = form.get("billing") === "annual" ? "annual" : "monthly";
  const name = String(form.get("name") ?? "").trim().slice(0, 120);

  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      shouldCreateUser: create,
      emailRedirectTo: `${await origin()}/auth/callback`,
      ...(create ? { data: { full_name: name, plan_interest: plan, billing_interest: billing } } : {}),
    },
  });
  if (error?.status === 429) return { error: "Too many tries in a row. Wait a minute, then ask for a new link." };
  // On sign-in, don't reveal whether an address has an account.
  if (error && (create || (error.status ?? 500) >= 500)) return { error: "We couldn't send the link. Please try again in a moment." };
  return { sent: email };
}

export const signUp = async (_: AuthState, form: FormData) => sendLink(form, true);
export const signIn = async (_: AuthState, form: FormData) => sendLink(form, false);

export async function signOut() {
  await (await getSupabase())?.auth.signOut();
  redirect("/");
}
