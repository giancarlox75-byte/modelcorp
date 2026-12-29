import { createUIMessageStreamResponse } from "ai";
import { after } from "next/server";
import { z } from "zod";
import { db, getSession, lockedOut, logError } from "@/lib/platform/db";
import { Problem, startRun } from "@/lib/platform/run";
import { realZone } from "@/lib/platform/clock";
import { readBody } from "@/lib/platform/body";

export const maxDuration = 800;

const body = z.object({
  chatId: z.uuid(),
  model: z.string().max(100).optional(),
  timezone: z.string().max(60).refine(realZone).optional().catch(undefined),
  ask: z.union([
    z.strictObject({ text: z.string().trim().max(30_000), files: z.array(z.uuid()).max(5).optional() }).refine((a) => a.text || a.files?.length),
    z.strictObject({ approvals: z.array(z.object({ id: z.string().max(200), approved: z.boolean() })).min(1).max(50) }),
  ]),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return Response.json({ error: "Sign in again to continue." }, { status: 401 });
  if (lockedOut(session)) return Response.json({ error: "This workspace's plan no longer includes teammates. Ask its owner." }, { status: 403 });
  const sent = await readBody(req, 200_000);
  const parsed = body.safeParse(sent && (await new Response(sent).json().catch(() => null)));
  if (!parsed.success) return Response.json({ error: "That message couldn't be read. It may be too long." }, { status: 400 });
  const { timezone } = parsed.data;
  if (timezone && timezone !== session.account.timezone) {
    // So that "tomorrow" and due dates mean what the customer means.
    await db().from("accounts").update({ timezone }).eq("id", session.account.id);
    session.account.timezone = timezone;
  }
  try {
    const { stream, done } = await startRun(session.account, parsed.data.chatId, parsed.data.ask, { pick: parsed.data.model });
    after(done);
    return createUIMessageStreamResponse({ stream });
  } catch (e) {
    if (e instanceof Problem) return Response.json({ error: e.message }, { status: e.status });
    await logError("chat", e, session.account.id);
    return Response.json({ error: "Something went wrong on our side. Try again." }, { status: 500 });
  }
}
