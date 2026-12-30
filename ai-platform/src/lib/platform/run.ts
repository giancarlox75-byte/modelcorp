import "server-only";
import { convertToModelMessages, generateId, generateText, isStepCount, isToolUIPart, streamText, toUIMessageStream, type UIMessage, type UIMessageChunk } from "ai";
import { getPlan } from "@/config/plans";
import { db, logActivity, logError, must, type Account } from "./db";
import { fileIdIn, filesForModel } from "./files";
import { modelOptions, modelsFor, options, searchTool, type Choice } from "./models";
import { instructions } from "./prompt";
import { buildTools } from "./tools";
import { credits, record, warnIfLow } from "./usage";
import { freeIsSpent } from "./watch";

export type Meta = { labels?: Record<string, string>; model?: string };
export type ChatMessage = UIMessage<Meta>;
export type Ask = { text: string; files?: string[] } | { approvals: { id: string; approved: boolean }[] };

/** A problem the customer can understand and act on. */
export class Problem extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

const MAX_STEPS = 24;

export async function loadMessages(account_id: string, chat_id: string): Promise<ChatMessage[]> {
  // Newest first and then reversed, because the database returns at most 1,000 rows.
  const rows = await must(db().from("messages").select("id, role, parts").eq("account_id", account_id).eq("chat_id", chat_id).order("seq", { ascending: false }).limit(200));
  return (rows.reverse() as ChatMessage[]).map((m) => ({ id: m.id, role: m.role, parts: m.parts }));
}

async function saveMessage(account_id: string, chat_id: string, m: ChatMessage) {
  await must(db().from("messages").upsert({ account_id, chat_id, id: m.id, role: m.role, parts: m.parts }).select("id"));
}

type Part = ChatMessage["parts"][number];

/** Applies the customer's decisions to the saved message. The browser never sends the action itself, so it can't change it. */
export function decide(m: ChatMessage, approvals: { id: string; approved: boolean }[]) {
  const waiting = m.parts.filter((p) => isToolUIPart(p) && p.state === "approval-requested");
  const decided: { part: Part; approved: boolean }[] = [];
  const parts = m.parts.map((p) => {
    if (!isToolUIPart(p) || p.state !== "approval-requested") return p;
    const a = approvals.find((x) => x.id === p.approval.id);
    if (!a) return p;
    decided.push({ part: p, approved: a.approved });
    return { ...p, state: "approval-responded", approval: { ...p.approval, approved: a.approved, ...(a.approved ? {} : { reason: "The customer declined this." }) } } as Part;
  });
  return { message: { ...m, parts }, decided, complete: decided.length === waiting.length && waiting.length > 0 };
}

/** The customer moved on without deciding: count that as a no. */
export function dropWaiting(m: ChatMessage): ChatMessage {
  return {
    ...m,
    parts: m.parts.map((p) =>
      isToolUIPart(p) && (p.state === "approval-requested" || p.state === "approval-responded")
        ? ({ ...p, state: "output-denied", approval: { id: p.approval.id, approved: false, reason: "The customer moved on without approving this." } } as Part)
        : p,
    ),
  };
}

/** What the model sees of earlier turns: words and our own tools' results, in a form any provider accepts. */
export function forModel(messages: ChatMessage[], files: Awaited<ReturnType<typeof filesForModel>>): ChatMessage[] {
  return messages
    .map((m) => ({
      ...m,
      parts: m.parts
        .flatMap((p): Part[] => {
          if (p.type !== "file") return [p];
          const f = files.get(fileIdIn(p.url) ?? "");
          return [f ?? { type: "text", text: `[The file "${p.filename}" was deleted.]` }];
        })
        .filter((p) => p.type === "file" || (p.type === "text" && p.text) || p.type === "step-start" || (isToolUIPart(p) && !p.providerExecuted))
        .map((p) => {
          const { providerMetadata: _a, callProviderMetadata: _b, resultProviderMetadata: _c, ...rest } = p as Part & Record<string, unknown>;
          return rest as Part;
        }),
    }))
    .filter((m) => m.parts.some((p) => p.type !== "step-start"));
}

const explain = (e: unknown) => (e instanceof Problem ? e.message : "Something went wrong on our side. Your work so far is saved. Try again.");
/** The words in an action's details, for the activity log. */
const words = (v: unknown): string[] => (typeof v === "string" ? [v] : v && typeof v === "object" ? Object.values(v).flatMap(words) : v === undefined || v === null || typeof v === "boolean" ? [] : [String(v)]);
const summary = (input: unknown) => words(input).join(", ").replace(/\s+/g, " ").slice(0, 300);

/** Starts one reply. Returns the stream for the browser, plus a promise that settles once everything is saved. */
export async function startRun(account: Account, chatId: string, ask: Ask, { routine = false, pick }: { routine?: boolean; pick?: string } = {}) {
  if (account.paused) throw new Problem("ModelCorp is paused. Resume it in Settings.", 423);
  const plan = getPlan(account.plan)!;
  const c = await credits(account);
  if (c.leftMicros <= 0) throw new Problem(`You've used this month's ${c.limit.toLocaleString("en-US")} credits. They renew on ${new Date(c.renews).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" })}, or you can upgrade in Settings.`, 402);
  if (account.plan === "starter" && (await freeIsSpent())) throw new Problem("Free accounts have used up what they share for today. Starter works again after midnight UTC, or upgrade in Settings to carry on now.", 429);
  const own = pick ? modelOptions(account.plan).find((m) => m.id === pick) : undefined;
  if (own?.locked) throw new Problem(`${own.name} is on Pro and Business. Choose another model, or upgrade in Settings.`, 402);
  const choices = modelsFor("main", own?.id);
  if (!choices.length) throw new Problem("The AI isn't connected yet.", 503);

  const run = (await db().rpc("claim_chat", { chat: chatId, account: account.id })).data as string | null;
  if (!run) throw new Problem("ModelCorp is still working. Wait for it to finish, or press Stop.", 409);
  const release = () => db().from("chats").update({ busy_until: null, stop: false }).eq("id", chatId).eq("run_id", run).then(() => {});

  let kit: Awaited<ReturnType<typeof buildTools>> | undefined;
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    const chat = await must(db().from("chats").select("project_id, title").eq("account_id", account.id).eq("id", chatId).single());
    const history = await loadMessages(account.id, chatId);
    const last = history.at(-1);
    let titling: Promise<unknown> = Promise.resolve();

    if ("text" in ask) {
      if (last?.role === "assistant") {
        const next = dropWaiting(last);
        if (JSON.stringify(next) !== JSON.stringify(last)) await saveMessage(account.id, chatId, next);
        history[history.length - 1] = next;
      }
      const wanted = ask.files ?? [];
      const found = wanted.length ? await must(db().from("files").select("id, name, type").eq("account_id", account.id).in("id", wanted)) : [];
      if (found.length !== new Set(wanted).size) throw new Problem("A file you attached is no longer there. Attach it again.");
      const m: ChatMessage = { id: generateId(), role: "user", parts: [...found.map((f): Part => ({ type: "file", mediaType: f.type, filename: f.name, url: `/api/files/${f.id}` })), { type: "text", text: ask.text }] };
      await saveMessage(account.id, chatId, m);
      history.push(m);
      if (chat.title === "New chat") titling = title(account.id, chatId, ask.text || found.map((f) => f.name).join(", "));
    } else {
      if (last?.role !== "assistant") throw new Problem("There's nothing waiting for approval.", 409);
      const { message, decided, complete } = decide(last, ask.approvals);
      if (!decided.length) throw new Problem("That was already decided.", 409);
      if (!complete) throw new Problem("Decide on every waiting action first.", 409);
      // Saved before anything runs, so the same approval can never be used twice.
      await saveMessage(account.id, chatId, message);
      history[history.length - 1] = message;
    }

    const stopper = new AbortController();
    kit = await buildTools({ account, chatId, projectId: chat.project_id, signal: stopper.signal });
    const { tools, asks, labels, connected, close } = kit;
    if ("approvals" in ask)
      for (const p of history.at(-1)!.parts)
        if (isToolUIPart(p) && p.state === "approval-responded") {
          const name = p.type === "dynamic-tool" ? p.toolName : p.type.slice(5);
          await logActivity({ account_id: account.id, chat_id: chatId, action: labels[name] ?? name, detail: summary(p.input), outcome: p.approval.approved ? "approved" : "declined" });
        }

    // Keeps our claim on the chat, and listens for Stop and Pause.
    timer = setInterval(async () => {
      const { data, error } = await db().rpc("keep_chat", { chat: chatId, run });
      if (!error && data === false) stopper.abort();
    }, 3000);

    const system = await instructions(account, chat.project_id, connected, routine);
    const files = await filesForModel(account.id, history.flatMap((m) => (m.role === "user" ? m.parts.flatMap((p) => (p.type === "file" ? (fileIdIn(p.url) ?? []) : [])) : [])));
    const modelMessages = await convertToModelMessages(forModel(history, files), { tools, ignoreIncompleteToolCalls: true });

    const attempt = (choice: Choice) => {
      let written = 0;
      let spent = 0;
      return streamText({
        model: choice.model,
        instructions: system,
        messages: modelMessages,
        tools: { ...searchTool(choice), ...tools },
        toolApproval: ({ toolCall }) => (asks.has(toolCall.toolName) ? "user-approval" : undefined),
        stopWhen: [isStepCount(MAX_STEPS), async () => (await credits(account)).leftMicros <= 0],
        // A whole website is one long answer. If it is cut off, nothing is saved.
        maxOutputTokens: account.plan === "starter" ? 16_000 : 32_000,
        maxRetries: 1,
        abortSignal: stopper.signal,
        providerOptions: options(choice, "medium"),
        onChunk: ({ chunk }) => {
          if (chunk.type === "text-delta") written += chunk.text.length;
        },
        onStepEnd: async (s) => {
          written = 0;
          spent = s.usage.totalTokens ?? 0;
          await record(account.id, chatId, routine ? "routine" : "chat", choice, s.usage, s.toolCalls.filter((t) => t.toolName === "web_search").length);
        },
        onAbort: async () => {
          // A stopped reply was still generated, so charge an estimate of it.
          const inputTokens = spent || Math.ceil((system.length + JSON.stringify(modelMessages, (_, v) => (typeof v === "string" && v.startsWith("data:") ? v.slice(0, 8000) : v)).length) / 4);
          if (written) await record(account.id, chatId, "stopped", choice, { inputTokens, outputTokens: Math.ceil(written / 3), totalTokens: 0 } as Parameters<typeof record>[4]);
        },
        onToolExecutionEnd: async (e) => {
          const name = e.toolCall.toolName;
          if (["set_plan", "read_document", "read_file", "calculate"].includes(name)) return;
          await logActivity({ account_id: account.id, chat_id: chatId, action: labels[name] ?? name, detail: summary(e.toolCall.input), outcome: e.toolOutput.type === "tool-error" ? "failed" : "done" });
        },
        onError: async ({ error }) => {
          await logError(`model ${choice.id}`, error, account.id);
        },
      });
    };

    let finished!: () => void;
    const done = new Promise<void>((r) => (finished = r));
    const end = async () => {
      clearInterval(timer);
      await close();
      await titling;
      await release();
      await warnIfLow(account).catch((e) => logError("credit warning", e, account.id));
      finished();
    };

    const stream = (async function* (): AsyncGenerator<UIMessageChunk> {
      let failed = false;
      for (const [i, choice] of choices.entries()) {
        const result = attempt(choice);
        const ui = toUIMessageStream<typeof tools, ChatMessage>({
          stream: result.stream as never,
          tools,
          originalMessages: history,
          generateMessageId: generateId,
          sendReasoning: false,
          sendSources: true,
          messageMetadata: ({ part }) => (part.type === "start" ? { labels, model: choice.id } : undefined),
          onError: explain,
          onStepEnd: async ({ responseMessage }) => saveMessage(account.id, chatId, responseMessage),
          onEnd: async ({ responseMessage }) => {
            if (responseMessage.parts.some((p) => p.type !== "step-start")) await saveMessage(account.id, chatId, responseMessage);
          },
        });
        // Hold back the opening until the provider really answers. If it fails first, the next one takes over.
        const held: UIMessageChunk[] = [];
        let answering = false;
        failed = false;
        for await (const chunk of chunks(ui)) {
          if (!answering && chunk.type === "error" && i < choices.length - 1 && !stopper.signal.aborted) {
            failed = true;
            break;
          }
          if (!answering && ["start", "start-step"].includes(chunk.type)) {
            held.push(chunk);
            continue;
          }
          if (!answering) {
            answering = true;
            yield* held;
          }
          yield chunk;
        }
        if (!failed) {
          if (!answering) yield* held;
          break;
        }
      }
    })();

    const [a, b] = toStream(
      (async function* () {
        try {
          yield* stream;
        } catch (e) {
          await logError("run", e, account.id);
          yield { type: "error", errorText: explain(e) } as UIMessageChunk;
        } finally {
          await end();
        }
      })(),
    ).tee();
    // One copy is always read to the end, so closing the tab doesn't stop the work.
    void (async () => {
      const r = b.getReader();
      while (!(await r.read()).done);
    })();
    return { stream: a, done };
  } catch (e) {
    clearInterval(timer);
    await kit?.close();
    await release();
    throw e;
  }
}

async function* chunks<T>(s: ReadableStream<T>) {
  const r = s.getReader();
  try {
    for (let x = await r.read(); !x.done; x = await r.read()) yield x.value;
  } finally {
    r.releaseLock();
  }
}
const toStream = <T,>(g: AsyncGenerator<T>) =>
  new ReadableStream<T>({
    async pull(c) {
      const x = await g.next();
      if (x.done) c.close();
      else c.enqueue(x.value);
    },
  });

async function title(account_id: string, chat_id: string, text: string) {
  let t = text.replace(/\s+/g, " ").slice(0, 60);
  try {
    const c = modelsFor("quick")[0];
    const r = await generateText({ model: c.model, instructions: "Name this chat in two to six words, in the language of the message. Reply with the name only, no quotes or full stop. Don't answer the message.", prompt: text.slice(0, 2000), maxOutputTokens: 600, providerOptions: options(c, "low"), abortSignal: AbortSignal.timeout(15_000) });
    await record(account_id, chat_id, "title", c, r.usage);
    t = r.text.trim().slice(0, 80) || t;
  } catch (e) {
    await logError("title", e, account_id);
  }
  await db().from("chats").update({ title: t }).eq("id", chat_id).eq("account_id", account_id);
}
