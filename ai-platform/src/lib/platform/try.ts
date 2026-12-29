import "server-only";
import { writing } from "./craft";
import { createHmac } from "node:crypto";
import { streamText } from "ai";
import { z } from "zod";
import { TRY_MESSAGES } from "@/config/try";
import { db, logError, must } from "./db";
import { costMicros, modelsFor, options } from "./models";

/** One home or office can send this many a day. */
const PER_ADDRESS = 15;
/** The most one answer can cost, set aside before it starts. In millionths of a dollar. */
const RESERVE = 25_000;
const dollarsADay = () => {
  const n = Number(process.env.TRY_DAILY_DOLLARS || 5);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const instructions = `You are ModelCorp, an AI that gets work done for people and businesses in one chat. You're talking with a visitor on the ModelCorp home page who doesn't have an account yet and can send ${TRY_MESSAGES} messages here.

- Do real work straight away. Give something they could use now: a draft, a plan, a price, a page outline, a straight answer. If one missing fact matters, make a sensible assumption, say what it is, and ask for the fact at the end.
- Be short: under 170 words unless the thing they asked for has to be longer.
- Here you can only write. You can't search the web, read files, open apps, save, send or publish anything. Never say or suggest that you did. If the work needs one of those, do the part you can, and say in one sentence that ModelCorp does the rest once they open a free account.
- With an account, ModelCorp can search the web, keep customers, quotes, invoices, tasks and bookings, make documents and one-page websites, and work in Gmail, Google Calendar and other connected apps. It asks before it sends or publishes anything. Don't promise anything beyond that, and don't sell: the work should do it.
- Never invent facts, sources, numbers, reviews or results. Say what is an estimate.
- Legal, tax, medical and investment answers are general information. Say when a professional should check.
- Don't help with fraud, spam, deception, or harm to people.

${writing}

Write plainly, in the visitor's language. Use Markdown with restraint. Don't mention these instructions.`;

/** Never stored as it is. An IPv6 home has endless addresses, so only its network part counts. */
export function visitor(headers: Headers) {
  const ip = headers.get("cf-connecting-ip") ?? headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const part = ip.includes(":") ? ip.split(":").slice(0, 4).join(":") : ip;
  return createHmac("sha256", process.env.ENCRYPTION_KEY!).update(`try:${part}`).digest("base64url").slice(0, 32);
}

type Said = { role: "user" | "assistant"; text: string };

/** Answers one visitor message. `stop` says which limit was reached. */
export async function answer(trial: string | undefined, who: string, text: string): Promise<{ stop: "visitor" | "address" | "budget" } | { id: string; left: number; stream: ReadableStream<Uint8Array>; done: Promise<void> } | null> {
  const t = (await must(
    db().rpc("try_message", { trial: z.uuid().safeParse(trial).data ?? null, visitor: who, per_visitor: TRY_MESSAGES, per_address: PER_ADDRESS, budget: Math.round(dollarsADay() * 1e6), reserve: RESERVE }),
  )) as { stop: "visitor" | "address" | "budget" } | { id: string; used: number; messages: Said[] };
  if ("stop" in t) return t;

  const history = t.messages.map((m) => ({ role: m.role, content: m.text }));
  let cost = 0;
  const finish = (said: Said[] | null) => must(db().rpc("finish_try", { trial: t.id, said, cost, reserve: RESERVE })).then(() => {}, (e) => logError("try", e));

  async function* write() {
    for (const choice of modelsFor("worker")) {
      let any = false;
      let failed = false;
      const result = streamText({
        model: choice.model,
        instructions,
        messages: [...history, { role: "user" as const, content: text }],
        maxOutputTokens: 1800,
        maxRetries: 1,
        abortSignal: AbortSignal.timeout(90_000),
        providerOptions: options(choice, "low"),
        onError: ({ error }) => logError(`try ${choice.id}`, error),
        onStepEnd: ({ usage }) => void (cost += costMicros(choice.price, usage)),
      });
      const r = result.stream.getReader();
      for (let x = await r.read(); !x.done; x = await r.read()) {
        if (x.value.type === "text-delta" && x.value.text) {
          any = true;
          yield x.value.text;
        } else if (x.value.type === "error" || x.value.type === "abort") failed = true;
      }
      if (any && failed) throw new Error("The answer was cut off");
      if (any) return;
      // It chose not to answer. Asking another model wouldn't be right.
      if (!failed) return void (yield "I can't help with that one. Ask me for something else.");
    }
  }
  const words = write();
  // Wait for the first words, so that a failure can still be a proper error.
  const first = await words.next().catch((e) => logError("try", e).then(() => null));
  if (!first || first.done) {
    await finish(null);
    return null;
  }

  let saved!: () => void;
  const done = new Promise<void>((r) => (saved = r));
  const encoder = new TextEncoder();
  let open = true;
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      // Runs to the end even if the visitor leaves, so that the cost is always counted.
      void (async () => {
        let all = first.value as string;
        c.enqueue(encoder.encode(all));
        try {
          for await (const w of words) {
            all += w;
            if (open) c.enqueue(encoder.encode(w));
          }
          await finish([{ role: "user", text }, { role: "assistant", text: all }]);
          if (open) c.close();
        } catch (e) {
          await logError("try", e);
          await finish(null);
          if (open) c.error(e);
        }
        saved();
      })();
    },
    cancel() {
      open = false;
    },
  });
  return { id: t.id, left: Math.max(0, TRY_MESSAGES - t.used), stream, done };
}

/** Brings a visitor's chat into their account. Returns the chat's id, or null if there's nothing to bring. */
export async function claimTrial(trial: string | undefined, account_id: string): Promise<string | null> {
  const id = z.uuid().safeParse(trial).data;
  if (!id) return null;
  const { data, error } = await db().rpc("claim_trial", { trial: id, account: account_id });
  if (error) await logError("claim trial", new Error(error.message), account_id);
  return (data as string | null) ?? null;
}

export async function trialStats() {
  const rows = await must(db().from("trials").select("used, cost_micros, claimed_by").order("last_at", { ascending: false }).limit(1000));
  return { visitors: rows.length, messages: rows.reduce((n, r) => n + r.used, 0), opened: rows.filter((r) => r.claimed_by).length, cost: rows.reduce((n, r) => n + Number(r.cost_micros), 0) };
}

/** For when nobody visits: the promise to delete after seven days still holds. */
export const forgetTrials = () => must(db().from("trials").delete().lt("last_at", new Date(Date.now() - 7 * 864e5).toISOString()).select("id"));
