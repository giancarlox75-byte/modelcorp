import "server-only";
import type { Profile } from "@/config/checkup";
import type { ReportEvery } from "@/config/report";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getPlan, type PlanId } from "@/config/plans";
import { getSupabase } from "@/lib/supabase";
import { setup } from "./env";

/**
 * Service client. It skips row security, so EVERY query made with it must be
 * limited by an account id that came from `requireAccount`, never from a request.
 */
export function db(): SupabaseClient {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Unwraps a Supabase result, so that a failed query can't pass for an empty one. */
export async function must<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}

export type Account = {
  id: string;
  name: string;
  use_case: string | null;
  goals: string;
  profile: Profile;
  onboarded_at: string | null;
  paused: boolean;
  plan: PlanId;
  billing_status: string;
  billing_period: string | null;
  period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  created_at: string;
  currency: string;
  business_details: string;
  pay_details: string;
  timezone: string;
  email_updates: boolean;
  pay_account_id: string | null;
  pay_ready: boolean;
  pay_on: boolean;
  booking_slug: string | null;
  booking_on: boolean;
  booking_blocked: boolean;
  booking_timezone: string;
  booking_hours: Record<string, [string, string][]>;
  booking_notice_hours: number;
  booking_days: number;
  booking_intro: string;
  trade: string | null;
  auto_remind: boolean;
  review_link: string;
  review_since: string | null;
  text_reminders: boolean;
  invite_code: string | null;
  report_every: ReportEvery;
  report_hour: number;
  credits_warned: string;
  steps_hidden: boolean;
};
export type Session = { user: { id: string; email: string; interest?: string }; account: Account; role: "owner" | "member" };

/** getUser has already checked that the token is real. */
function signedInWithPassword(token: string) {
  const { amr } = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8")) as { amr?: { method: string }[] };
  return Boolean(amr?.some((m) => m.method === "password"));
}

/** The signed-in person and their account, or null. */
export const getSession = cache(async (): Promise<Session | null> => {
  if (!setup().data) return null;
  const supabase = await getSupabase();
  const user = (await supabase?.auth.getUser())?.data.user;
  if (!user?.email || !supabase) return null;
  // People only ever sign in with a link sent to their email. Supabase also accepts passwords from anyone who calls it
  // directly, so a stranger could register someone else's address and wait for them to confirm it.
  const token = (await supabase.auth.getSession()).data.session?.access_token;
  if (!token || signedInWithPassword(token)) return null;
  const rows = await must(db().from("members").select("role, accounts(*)").eq("user_id", user.id).order("created_at").limit(1));
  const row = rows[0] as unknown as { role: "owner" | "member"; accounts: Account } | undefined;
  return row ? { user: { id: user.id, email: user.email, interest: user.user_metadata?.plan_interest }, account: row.accounts, role: row.role } : null;
});

/** A teammate can't use a workspace whose plan no longer includes a team. */
export const lockedOut = (s: Session) => s.role === "member" && getPlan(s.account.plan)!.limits.seats < 2;

/** For pages and form actions: sends signed-out people to sign in. */
export async function requireAccount(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/login");
  return s;
}

export function isAdmin(email: string) {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.toLowerCase());
}

export async function logError(source: string, error: unknown, account_id?: string) {
  const message = (error instanceof Error ? error.message : String(error)).slice(0, 500);
  console.error(`[${source}]`, message);
  await db().from("errors").insert({ source, message, account_id: account_id ?? null });
}

export async function logActivity(a: { account_id: string; chat_id?: string | null; action: string; detail?: string; outcome: "done" | "approved" | "declined" | "blocked" | "failed" }) {
  await db().from("activity").insert({ ...a, detail: (a.detail ?? "").slice(0, 300) });
}
