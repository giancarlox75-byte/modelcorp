import { after } from "next/server";
import { z } from "zod";
import { ASSIST_LENGTH } from "@/config/assistant";
import { answerVisitor, findAssistant, leadInput, saveLead, visitorOf } from "@/lib/platform/assistant";
import { readBody } from "@/lib/platform/body";
import { getSession, logError } from "@/lib/platform/db";

export const maxDuration = 120;

const body = z.union([
  z.strictObject({ key: z.uuid(), chat: z.uuid().optional(), text: z.string().trim().min(1).max(ASSIST_LENGTH) }),
  z.strictObject({ key: z.uuid(), lead: leadInput.omit({ timing: true, needs_person: true, urgent: true }) }),
]);
const no = (status: number, reason: string, error = "") => Response.json({ reason, error }, { status });

/** A visitor's message to a business's assistant, or their details when it can't answer. */
export async function POST(req: Request) {
  if (!["same-origin", null].includes(req.headers.get("sec-fetch-site"))) return no(403, "origin");
  const sent = await readBody(req, 20_000);
  const parsed = body.safeParse(sent && (await new Response(sent).json().catch(() => null)));
  if (!parsed.success) return no(400, "text", "Check your name, your email address or phone number, and your message.");
  const d = parsed.data;
  try {
    const f = await findAssistant(d.key);
    const test = Boolean(f && !f.assistant.blocked && (await getSession())?.account.id === f.account.id);
    if (!f || (!f.on && !test)) return no(404, "off");
    if ("lead" in d) {
      if (!d.lead.email && !d.lead.phone) return no(400, "text", "Add an email address or a phone number.");
      if (!test) after((await saveLead(f.account, null, { ...d.lead, timing: "", needs_person: false })).tell());
      return Response.json({ ok: true });
    }
    const a = await answerVisitor(f.account, f.assistant, { chat: d.chat, who: visitorOf(req.headers), text: d.text, test });
    if ("stop" in a) return no(a.stop === "failed" ? 502 : 429, a.stop!);
    after(a.done);
    return new Response(a.stream, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store, no-transform", "X-Content-Type-Options": "nosniff", "X-Chat": a.id } });
  } catch (e) {
    await logError("assistant", e);
    return no(500, "failed");
  }
}
