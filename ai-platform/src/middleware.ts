import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/** Addresses that are ours. Anything else that reaches us is a customer's own domain. */
function isOurs(host: string) {
  const own = new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").hostname;
  return host === own || host === `www.${own}` || host === "localhost" || host === "127.0.0.1" || host.endsWith(".workers.dev");
}

/** A customer's domain shows their website and nothing else: not our pages, and never the app. */
function theirSite(request: NextRequest, host: string) {
  const part = /^\/(|lead|[0-9a-f-]{36})$/.exec(request.nextUrl.pathname)?.[1];
  if (part === undefined || !/^[a-z0-9.-]{4,200}$/.test(host) || !host.includes(".")) return new NextResponse("There's nothing at this address.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  const to = request.nextUrl.clone();
  to.pathname = `/s/${host}${part && `/${part}`}`;
  return NextResponse.rewrite(to);
}

/** Limits what our own pages may load. Customers' websites have their own, stricter rules (see sites.ts). */
function guard(response: NextResponse, path: string) {
  if (/^\/(s|api|assist)\//.test(path)) return response;
  const rules = ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"];
  // Where private things are shown, nothing can be loaded from or sent to anywhere else. (Setup may count sign-ups, if the visitor agreed.)
  if (/^\/(app|i|book|booking|stop|login|signup|auth)(\/|$)/.test(path) && path !== "/app/welcome")
    rules.push("default-src 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:");
  response.headers.set("Content-Security-Policy", rules.join("; "));
  response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export async function middleware(request: NextRequest) {
  const host = (request.headers.get("host") ?? "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  if (process.env.CUSTOM_DOMAIN_TARGET && !isOurs(host)) return theirSite(request, host);
  const path = request.nextUrl.pathname;
  if (!/^\/(app|account)(\/|$)/.test(path)) return guard(NextResponse.next(), path);

  // The app: keeps the session fresh, and sends signed-out visitors to sign in.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const toLogin = NextResponse.redirect(new URL("/login", request.url));
  if (!url || !key) return toLogin;

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  return data.user ? guard(response, path) : toLogin;
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
