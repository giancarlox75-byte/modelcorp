import { after } from "next/server";
import { db, must } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { liveHeaders, livePage } from "@/lib/platform/sites";

type Props = { params: Promise<{ slug: string }> };

/** A customer's live website. */
export async function GET(_: Request, { params }: Props) {
  const { slug } = await params;
  const s = setup().data ? await must(db().from("sites").select("slug, html, blocked, accounts(plan)").eq("slug", slug).maybeSingle()) : null;
  if (!s || s.blocked) return new Response("There's no website at this address.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  after(async () => void (await db().rpc("count_view", { site: s.slug })));
  return new Response(livePage(s.slug, s.html, (s.accounts as unknown as { plan: string }).plan === "starter"), { headers: liveHeaders(s.slug) });
}
