import { cookies } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { TRY_COOKIE, TRY_LENGTH } from "@/config/try";
import { readBody } from "@/lib/platform/body";
import { getSession, logError } from "@/lib/platform/db";
import { setup, siteUrl } from "@/lib/platform/env";
import { answer, visitor } from "@/lib/platform/try";

export const maxDuration = 120;

const body = z.strictObject({ text: z.string().trim().min(1).max(TRY_LENGTH) });
const no = (status: number, reason: string, error = "") => Response.json({ reason, error }, { status });

/** The chat on the home page, for people without an account. */
export async function POST(req: Request) {
  const can = setup();
  if (!can.data || !can.ai) return no(503, "off");
  // Other websites can't spend our budget through their visitors.
  if (!["same-origin", null].includes(req.headers.get("sec-fetch-site"))) return no(403, "origin");
  const sent = await readBody(req, 20_000);
  const parsed = body.safeParse(sent && (await new Response(sent).json().catch(() => null)));
  if (!parsed.success) return no(400, "text", `Keep it under ${TRY_LENGTH.toLocaleString("en-US")} characters.`);
  const jar = await cookies();
  try {
    if (jar.getAll().some((c) => c.name.startsWith("sb-")) && (await getSession())) return no(409, "account");
    const a = await answer(jar.get(TRY_COOKIE)?.value, visitor(req.headers), parsed.data.text);
    if (!a) return no(502, "failed", "Something went wrong on our side. Try again.");
    if ("stop" in a) return no(429, a.stop);
    after(a.done);
    jar.set(TRY_COOKIE, a.id, { httpOnly: true, sameSite: "lax", secure: siteUrl().startsWith("https:"), path: "/", maxAge: 7 * 86400 });
    return new Response(a.stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Content-Type-Options": "nosniff", "X-Left": String(a.left) } });
  } catch (e) {
    await logError("try", e);
    return no(500, "failed", "Something went wrong on our side. Try again.");
  }
}
