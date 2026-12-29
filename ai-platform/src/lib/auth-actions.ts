"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { PLAN_COOKIE } from "@/config/growth";
import { getPlan } from "@/config/plans";
import { getSupabase } from "@/lib/supabase";

export type AuthState = { done?: boolean; sent?: string; error?: string } | undefined;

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

/** The email also shows a code. It helps when the email opens on another device, or in another app on the phone. */
export async function withCode(_: AuthState, form: FormData): Promise<AuthState> {
  const supabase = await getSupabase();
  const email = String(form.get("email") ?? "").trim();
  const token = String(form.get("code") ?? "").replace(/\s/g, "");
  if (!supabase || !/^\d{6,10}$/.test(token)) return { sent: email, error: "Type the numbers from the email." };
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { sent: email, error: "That code doesn't match, or it has expired. Check it, or ask for a new email." };
  return { sent: email, done: true };
}

/** Google proves the email address, so there is no link to wait for. */
export async function withGoogle(form: FormData) {
  const supabase = await getSupabase();
  if (!supabase) redirect("/login");
  const plan = getPlan(String(form.get("plan") ?? ""));
  if (plan) (await cookies()).set(PLAN_COOKIE, `${plan.id}.${form.get("billing") === "annual" ? "annual" : "monthly"}`, { httpOnly: true, sameSite: "lax", maxAge: 3600, path: "/" });
  const { data, error } = await supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${await origin()}/auth/callback`, queryParams: { prompt: "select_account" } } });
  redirect(error || !data.url ? "/login?error=google" : data.url);
}

export async function signOut() {
  await (await getSupabase())?.auth.signOut();
  redirect("/");
}
