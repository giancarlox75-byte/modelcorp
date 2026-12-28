import { NextResponse, type NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const supabase = await getSupabase();
  const to = (path: string) => NextResponse.redirect(new URL(path, process.env.NEXT_PUBLIC_SITE_URL || request.url));
  if (!code || !supabase) return to("/login?error=link");
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return to("/login?error=link");
  const isNew = Date.now() - Date.parse(data.user.created_at) < 60 * 60 * 1000;
  return to(isNew ? "/account?welcome=1" : "/account");
}
