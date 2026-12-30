import { after } from "next/server";
import { siteAssistant } from "@/lib/platform/assistant";
import { db } from "@/lib/platform/db";
import { findSite, liveHeaders, livePage, showApp, siteBase, siteLink } from "@/lib/platform/sites";

type Props = { params: Promise<{ slug: string }> };

/** A customer's live website, at our address or on their own domain (see middleware.ts). */
export async function GET(_: Request, { params }: Props) {
  const key = decodeURIComponent((await params).slug);
  const s = await findSite(key);
  if (!s || s.blocked) return new Response("There's no website at this address.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  // Their plan no longer includes a domain: visitors still arrive.
  if (key.includes(".") && !s.domain) return new Response(null, { status: 302, headers: { Location: siteLink(s.slug) } });
  after(async () => void (await db().rpc("count_view", { site: s.slug })));
  const base = siteBase(key);
  if (s.app) return showApp(base, s);
  const ask = await siteAssistant(s.account_id).catch(() => null);
  return new Response(livePage(base, s.html, s.plan === "starter", ask), { headers: { ...liveHeaders(base), ...(s.domain ? { Link: `<https://${s.domain}/>; rel="canonical"` } : {}) } });
}
