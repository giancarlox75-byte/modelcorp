"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { integrations } from "@/lib/config";

export type AuthState = { error?: string; message?: string } | undefined;

function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/app") ? n : "/app";
}

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  if (!integrations.supabase()) return { error: "Authentication is not configured yet. See /setup." };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  redirect(safeNext(form.get("next")));
}

export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  if (!integrations.supabase()) return { error: "Authentication is not configured yet. See /setup." };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  const fullName = String(form.get("full_name") ?? "").trim();
  const inviteRaw = String(form.get("invite") ?? "");
  const invite = /^[0-9a-f]{32,80}$/.test(inviteRaw) ? inviteRaw : null;
  const role = invite || form.get("role") === "contractor" ? "contractor" : "customer";
  const intent = String(form.get("intent") ?? "");
  const phone = String(form.get("phone") ?? "").trim();
  const postal = String(form.get("postal_code") ?? "").trim();

  if (!email || !fullName) return { error: "Name and email are required." };
  if (password.length < 8) return { error: "Use a password of at least 8 characters." };

  const supabase = await createClient();
  const origin = (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      // An invitation links the new login to its company record (see 0017).
      data: { full_name: fullName, role, ...(invite ? { invite } : {}) },
      emailRedirectTo: `${origin}/auth/callback`,
    },
  });
  if (error) return { error: error.message };

  // In-home consultation requests become leads for the field team.
  if (intent === "consultation") {
    const admin = createAdminClient();
    if (admin) {
      await admin.from("leads").insert({
        customer_id: data.user?.id ?? null,
        full_name: fullName,
        email,
        phone: phone || null,
        postal_code: postal || null,
        source: "website",
      });
    }
  }

  if (!data.session) {
    return { message: "Check your inbox to confirm your email, then sign in." };
  }
  redirect("/app");
}

export async function signOut() {
  if (integrations.supabase()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
