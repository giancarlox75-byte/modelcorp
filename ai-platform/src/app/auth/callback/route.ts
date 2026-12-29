import { NextResponse, type NextRequest } from "next/server";
import { INVITE_COOKIE, PLAN_COOKIE } from "@/config/growth";
import { getPlan } from "@/config/plans";
import { TRY_COOKIE } from "@/config/try";
import { rememberInvite } from "@/lib/platform/invites";
import { db, getSession, logError, must } from "@/lib/platform/db";
import { claimTrial } from "@/lib/platform/try";
import { getSupabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await getSupabase();
  const to = (path: string) => NextResponse.redirect(new URL(path, process.env.NEXT_PUBLIC_SITE_URL || request.url));
  const typed = request.nextUrl.searchParams.has("in");
  if ((!code && !typed) || !supabase) return to(`/login?error=${request.nextUrl.searchParams.has("error") ? "google" : "link"}`);
  const { data, error } = code ? await supabase.auth.exchangeCodeForSession(code) : await supabase.auth.getUser();
  if (error || !data.user) return to("/login?error=link");
  const isNew = Date.now() - Date.parse(data.user.created_at) < 60 * 60 * 1000;

  // Google doesn't carry the plan they chose, so a cookie does.
  const [plan, billing] = request.cookies.get(PLAN_COOKIE)?.value.split(".") ?? [];
  if (getPlan(plan) && !data.user.user_metadata?.plan_interest) await supabase.auth.updateUser({ data: { plan_interest: plan, billing_interest: billing } });
  const invited = request.cookies.get(INVITE_COOKIE)?.value;
  if (invited && isNew) {
    const s = await getSession().catch(() => null);
    if (s?.role === "owner") await rememberInvite(s.account.id, invited).catch((e) => logError("invitation", e));
  }

  // They tried the chat first: carry on in it, and skip the setup questions.
  const trial = request.cookies.get(TRY_COOKIE)?.value;
  const session = trial ? await getSession().catch(() => null) : null;
  // A shared workspace shouldn't show teammates what someone tried before joining.
  if (session?.role === "owner") {
    const chat = await claimTrial(trial, session.account.id);
    const wantsPaid = Boolean(getPlan(session.user.interest)?.price.monthly) && !session.account.onboarded_at;
    if (chat && !wantsPaid) {
      if (!session.account.onboarded_at) await must(db().from("accounts").update({ onboarded_at: new Date().toISOString() }).eq("id", session.account.id).select("id"));
      const response = to(`/app/c/${chat}${session.account.onboarded_at ? "" : "?new=1"}`);
      response.cookies.delete(TRY_COOKIE);
      return response;
    }
  }
  return to(isNew ? "/app/welcome" : "/app");
}
