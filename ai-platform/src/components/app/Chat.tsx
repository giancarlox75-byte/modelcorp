"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithApprovalResponses } from "ai";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Logo } from "@/components/Logo";
import { appOfTool } from "@/config/connectors";
import { pickedModel } from "@/config/models";
import { ModelPicker, type ModelOption } from "../ModelPicker";
import { newChat } from "@/lib/platform/actions";
import type { ChatMessage } from "@/lib/platform/run";
import { Icon } from "./Icon";
import { Md } from "./Md";
import { PickFiles, upload, type Attached } from "./Upload";
import { ReadAloud, Talk } from "./Voice";
import { Working } from "./Working";

const starters: Record<string, string[]> = {
  individual: ["Help me plan my week around what matters most.", "Research this for me and tell me what you'd do: ", "Turn my rough notes into something I can send: "],
  entrepreneur: ["Is this business worth starting? Research it and give me a straight answer: ", "Find my biggest competitors and what they get wrong.", "Build me a one-page website for my business."],
  business: ["Look at my business and find what I'm missing.", "Build me a website that brings in inquiries.", "Write a quote for a customer: "],
  team: ["Summarise where our project stands and what's stuck.", "Turn this meeting into decisions and next steps: ", "Compare our options and recommend one: "],
};

type Part = ChatMessage["parts"][number];
type Labels = Record<string, string>;

export function NewChat({ models, projectId, project, use, ideas, blocked, upgrade, ask }: { ideas?: string[]; upgrade?: React.ReactNode; ask: string; models: ModelOption[]; projectId: string | null; project?: string; use: string; blocked?: string }) {
  const router = useRouter();
  const [text, setText] = useState(ask);
  const attach = useAttached();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  // Typed on the home page before signing up.
  useEffect(() => {
    try {
      if (ask) return; // They chose something else. What they typed waits for the next new chat.
      const saved = localStorage.getItem("mc-ask");
      localStorage.removeItem("mc-ask");
      if (saved) setText(saved);
    } catch {}
  }, [ask]);
  const send = async () => {
    setBusy(true);
    try {
      const id = await newChat(projectId);
      sessionStorage.setItem(`ask:${id}`, JSON.stringify({ text: text.trim(), files: attach.files }));
      router.push(`/app/c/${id}`);
    } catch {
      setBusy(false);
      setError("The chat couldn't be started. Try again.");
    }
  };
  return (
    <div className="newchat">
      <h1>{project ?? "What do you want done?"}</h1>
      {upgrade}
      <Composer {...{ text, setText, box, models, attach }} onSend={send} busy={busy} blocked={blocked} error={error} label="Your request" />
      <ul className="starters">
        {(ideas ?? starters[use] ?? starters.business).map((s) => (
          <li key={s}>
            <button
              type="button"
              onClick={() => {
                setText(s);
                box.current?.focus();
              }}
            >
              {s.replace(/: $/, "…")}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Attach = ReturnType<typeof useAttached>;
function useAttached() {
  const [files, setFiles] = useState<Attached[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = async (list: File[]) => {
    setError("");
    setBusy(true);
    let left = 5 - files.length;
    for (const f of list) {
      if (left-- <= 0) {
        setError("You can attach up to five files to a message.");
        break;
      }
      try {
        const done = await upload(f);
        setFiles((x) => [...x, done]);
      } catch (e) {
        setError(`${f.name}: ${(e as Error).message}`);
      }
    }
    setBusy(false);
  };
  return { files, busy, error, add, remove: (id: string) => setFiles((x) => x.filter((f) => f.id !== id)), clear: () => setFiles([]) };
}

function Composer({ attach, models, text, setText, onSend, onStop, working, busy, blocked, error, label, box }: { attach: Attach; models: ModelOption[]; text: string; setText: (s: string) => void; onSend: () => void; onStop?: () => void; working?: boolean; busy?: boolean; blocked?: string; error?: string; label: string; box?: React.RefObject<HTMLTextAreaElement | null> }) {
  const [deaf, setDeaf] = useState("");
  const can = Boolean(text.trim() || attach.files.length) && !working && !busy && !attach.busy && !blocked;
  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (can) onSend();
      }}
    >
      {(blocked || error || attach.error || deaf) && (
        <p className="composer-note" role="alert">
          {blocked || error || attach.error || deaf}
        </p>
      )}
      <div
        className="composer-box"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (!e.dataTransfer.files.length) return;
          e.preventDefault();
          void attach.add([...e.dataTransfer.files]);
        }}
      >
        {attach.files.length > 0 && (
          <ul className="attached" aria-label="Attached files">
            {attach.files.map((f) => (
              <li key={f.id}>
                <span>{f.name}</span>
                <button type="button" className="textbtn" aria-label={`Remove ${f.name}`} onClick={() => attach.remove(f.id)}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
        <textarea
          ref={box}
          aria-label={label}
          placeholder="Ask, or describe what you want done"
          rows={2}
          maxLength={30000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPaste={(e) => {
            if (!e.clipboardData.files.length) return;
            e.preventDefault();
            void attach.add([...e.clipboardData.files]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia("(pointer: fine)").matches) {
              e.preventDefault();
              if (can) onSend();
            }
          }}
        />
        <div className="composer-row">
          <div className="composer-tools">
            <PickFiles busy={attach.busy} onPick={attach.add} icon>
              Add files
            </PickFiles>
            <Talk
              text={text}
              setText={(t) => {
                setDeaf("");
                setText(t);
              }}
              onError={setDeaf}
            />
            <ModelPicker options={models} />
          </div>
          {working ? (
            <button type="button" className="go" aria-label="Stop" onClick={onStop}>
              <Icon name="stop" />
            </button>
          ) : (
            <button type="submit" className="go" disabled={!can} aria-label="Send">
              <Icon name="up" />
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export function Chat({ models, id, initial, busy, labels: known, blocked, upgrade }: { upgrade?: React.ReactNode; models: ModelOption[]; id: string; initial: ChatMessage[]; busy: boolean; labels: Labels; blocked?: string }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const attach = useAttached();
  const transport = useMemo(
    () =>
      new DefaultChatTransport<ChatMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages }) => {
          const last = messages.at(-1)!;
          const ask = last.role === "user" ? { text: last.parts.map((p) => (p.type === "text" ? p.text : "")).join(""), files: last.parts.flatMap((p) => (p.type === "file" ? [p.url.split("/").pop()!] : [])) } : { approvals: last.parts.flatMap((p) => (isToolUIPart(p) && p.state === "approval-responded" ? [{ id: p.approval.id, approved: p.approval.approved }] : [])) };
          return { body: { chatId: id, ask, model: pickedModel(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } };
        },
      }),
    [id],
  );
  const { messages, sendMessage, setMessages, addToolApprovalResponse, status, error, clearError } = useChat<ChatMessage>({
    id,
    messages: initial,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
    onFinish: () => router.refresh(),
  });
  const [stopping, setStopping] = useState(false);
  const working = status === "submitted" || status === "streaming" || busy;

  // The first message was typed on the previous page.
  useEffect(() => {
    const first = sessionStorage.getItem(`ask:${id}`);
    if (!first) return;
    sessionStorage.removeItem(`ask:${id}`);
    const { text, files } = JSON.parse(first) as { text: string; files: Attached[] };
    void sendMessage({ text, files: parts(files) });
  }, [id, sendMessage]);

  // Opened while a reply is still being written elsewhere: follow along until it is done.
  useEffect(() => {
    if (!busy || status !== "ready") return;
    const t = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(t);
  }, [busy, status, router]);
  const seen = useRef(initial);
  useEffect(() => {
    if (status === "ready" && seen.current !== initial && initial.length) setMessages(initial);
    seen.current = initial;
  }, [initial, status, setMessages]);
  useEffect(() => {
    if (!working) setStopping(false);
  }, [working]);

  const near = useRef(true);
  useEffect(() => {
    const on = () => (near.current = innerHeight + scrollY > document.documentElement.scrollHeight - 160);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (near.current) scrollTo(0, document.documentElement.scrollHeight);
  }, [messages, status]);

  const labels = useMemo(() => Object.assign({}, known, ...messages.map((m) => m.metadata?.labels ?? {})) as Labels, [known, messages]);
  const last = messages.at(-1);
  const waiting = last?.parts.filter((p) => isToolUIPart(p) && p.state === "approval-requested").length ?? 0;
  let problem = "";
  if (error) {
    problem = "The connection dropped. Reload to see what was saved.";
    try {
      problem = (JSON.parse(error.message) as { error: string }).error;
    } catch {
      if (/^[A-Z].*\.$/.test(error.message)) problem = error.message;
    }
  }

  return (
    <div className="chat">
      <h1 className="sr">Chat</h1>
      <ol className="turns">
        {messages.map((m) => (
          <li key={m.id} className={`turn turn-${m.role}`}>
            <span className="sr">{m.role === "user" ? "You" : "ModelCorp"}</span>
            <Turn message={m} labels={labels} live={working && m === last} open={m === last} onDecide={(aid, approved) => addToolApprovalResponse({ id: aid, approved })} />
          </li>
        ))}
      </ol>
      <Working on={working}>
        {working ? (stopping ? "Stopping" : "Working") : waiting ? `Waiting for your decision on ${waiting === 1 ? "one action" : `${waiting} actions`}` : ""}
      </Working>
      {upgrade}
      <Composer
        attach={attach}
        models={models}
        text={text}
        setText={(t) => {
          setText(t);
          if (error) clearError();
        }}
        label="Message"
        working={working}
        blocked={blocked}
        error={problem}
        onSend={() => {
          near.current = true;
          void sendMessage({ text: text.trim(), files: parts(attach.files) });
          setText("");
          attach.clear();
        }}
        onStop={() => {
          setStopping(true);
          void fetch("/api/chat/stop", { method: "POST", body: JSON.stringify({ chatId: id }) });
        }}
      />
    </div>
  );
}

const parts = (files: Attached[]) => files.map((f) => ({ type: "file" as const, mediaType: f.type, filename: f.name, url: `/api/files/${f.id}` }));
/** Only ever our own files. An address the AI or an app supplied is never loaded. */
const ours = (url: string) => /^\/api\/files\/[0-9a-f-]{36}$/.test(url);

const hint = (input: unknown) => {
  const i = (input ?? {}) as Record<string, unknown>;
  const v = i.title ?? i.query ?? i.subject ?? i.fact ?? i.name ?? (i.action as { query?: string } | undefined)?.query;
  return typeof v === "string" ? v : typeof i.role === "string" ? i.role : "";
};

function Turn({ message, labels, live, open, onDecide }: { message: ChatMessage; labels: Labels; live: boolean; open: boolean; onDecide: (id: string, approved: boolean) => void }) {
  if (message.role === "user") {
    const said = message.parts.map((p) => (p.type === "text" ? p.text : "")).join("");
    const files = message.parts.flatMap((p) => (p.type === "file" && ours(p.url) ? [p] : []));
    return (
      <>
        {files.length > 0 && (
          <ul className="sent-files">
            {files.map((f) => (
              <li key={f.url}>
                <a href={f.url} target="_blank" rel="noopener">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {f.mediaType.startsWith("image/") ? <img src={f.url} alt={f.filename ?? "Picture"} /> : f.filename}
                </a>
              </li>
            ))}
          </ul>
        )}
        {said && <p className="said">{said}</p>}
      </>
    );
  }
  const plan = message.parts.filter((p) => p.type === "tool-set_plan").at(-1);
  const sources = [...new Map(message.parts.flatMap((p) => (p.type === "source-url" && /^https?:/.test(p.url) ? [[p.url, p] as const] : []))).values()];
  return (
    <>
      {message.parts.map((p, i) => {
        if (p.type === "text") return <Md key={i}>{p.text}</Md>;
        if (!isToolUIPart(p)) return null;
        const name = getToolName(p);
        if (name === "code_execution" || name.endsWith("code_execution")) return null;
        if (name === "set_plan") return p === plan ? <PlanList key={p.toolCallId} input={p.input} live={live} /> : null;
        return <Step key={p.toolCallId} part={p} name={name} label={labels[name] ?? name.replace(/^([a-z0-9_]+?)_[0-9a-f]{4}_/, (_, app: string) => `${app[0].toUpperCase()}${app.slice(1)}: `).replace(/_/g, " ")} live={live} open={open} onDecide={onDecide} />;
      })}
      {open && !live && <ReadAloud text={message.parts.map((p) => (p.type === "text" ? p.text : "")).join("\n")} />}
      {sources.length > 0 && !live && (
        <details className="sources">
          <summary>{sources.length === 1 ? "1 source" : `${sources.length} sources`}</summary>
          <ol>
            {sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer nofollow">
                  {s.title || new URL(s.url).hostname}
                </a>
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}

function PlanList({ input, live }: { input: unknown; live: boolean }) {
  const steps = ((input as { steps?: { title?: string; status?: string }[] } | undefined)?.steps ?? []).filter((s) => s?.title);
  const words: Record<string, string> = { done: "Done", doing: live ? "Doing now" : "Not finished", todo: "To do" };
  return (
    <ol className="plan-steps" aria-label="Plan">
      {steps.map((s, i) => (
        <li key={i} data-status={s.status}>
          <i className={`mark mark-${s.status === "done" ? "available" : s.status === "doing" ? "first" : "planned"}`} aria-hidden />
          {s.title}
          <span>{words[s.status ?? "todo"]}</span>
        </li>
      ))}
    </ol>
  );
}

function Step({ part, name, label, live, open, onDecide }: { part: Extract<Part, { toolCallId: string }>; name: string; label: string; live: boolean; open: boolean; onDecide: (id: string, approved: boolean) => void }) {
  if (part.state === "approval-requested" && open) return <Approval app={appOfTool(name)} label={label} input={part.input} onDecide={(ok) => onDecide(part.approval.id, ok)} />;
  const out = part.state === "output-available" ? (part.output as { id?: string; title?: string; kind?: string; error?: string; role?: string; result?: string; picture?: string; name?: string; link?: string; total?: string; customer?: string; status?: string } | undefined) : undefined;
  if (out?.id && out.title && (name === "create_document" || name === "update_document"))
    return (
      <Link className="made" href={`/app/documents/${out.id}`}>
        <b>{out.title}</b>
        <span>{name === "create_document" ? `New ${out.kind}` : `Updated ${out.kind}`}</span>
        <span className="textlink">Open</span>
      </Link>
    );
  if (out?.picture && ours(`/api/files/${out.picture}`))
    return (
      <a className="made-picture" href={`/api/files/${out.picture}`} target="_blank" rel="noopener">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/files/${out.picture}`} alt={out.name ?? "Picture"} />
      </a>
    );
  if (out?.id && out.total && ["save_invoice", "issue_invoice"].includes(name))
    return (
      <Link className="made" href={`/app/money/${out.id}`}>
        <b>
          {out.title}, {out.total}
        </b>
        <span>{out.status === "draft" ? `Draft for ${out.customer}` : `For ${out.customer}`}</span>
        <span className="textlink">Open</span>
      </Link>
    );
  if (out?.link && name === "publish_website")
    return (
      <a className="made" href={out.link} target="_blank" rel="noopener">
        <b>{out.title}</b>
        <span>Online now</span>
        <span className="textlink">Open</span>
      </a>
    );
  const failed = part.state === "output-error" || Boolean(out?.error);
  // Undecided in an older turn: the server has already counted it as a no.
  const state = failed ? "Failed" : part.state === "output-denied" || part.state === "approval-requested" || (part.state === "approval-responded" && !part.approval.approved) ? "Declined" : part.state === "output-available" ? "Done" : live ? "Working" : "Stopped";
  const mark = state === "Done" ? "available" : state === "Working" ? "first" : state === "Stopped" ? "planned" : "vision";
  const app = appOfTool(name);
  const row = (
    <>
      <span className="step-app">
        <i className={`mark mark-${mark}`} aria-hidden />
        {app && <Logo id={app} />}
      </span>
      <b>{label}</b>
      <span className="step-hint">{hint(part.input)}</span>
      <span>{state}</span>
    </>
  );
  if (out?.result)
    return (
      <details className="step-more">
        <summary className="step">{row}</summary>
        <Md>{out.result}</Md>
      </details>
    );
  return <div className="step">{row}</div>;
}

function Approval({ app, label, input, onDecide }: { app?: string; label: string; input: unknown; onDecide: (ok: boolean) => void }) {
  const fields = Object.entries((input ?? {}) as Record<string, unknown>).filter(([k, v]) => v !== undefined && v !== null && v !== "" && !/^(id|document_id)$/.test(k));
  return (
    <section className="approve white" aria-label={`Approve: ${label}`}>
      {app && (
        <div className="approve-app">
          <Logo id={app} />
        </div>
      )}
      <h2>{label}?</h2>
      <dl>
        {fields.map(([k, v]) => (
          <div key={k}>
            <dt>{k.replace(/[_-]+/g, " ")}</dt>
            <dd>{typeof v === "string" ? v : JSON.stringify(v, null, 2)}</dd>
          </div>
        ))}
      </dl>
      <div className="btns">
        <button type="button" className="btn btn-solid btn-sm" onClick={() => onDecide(true)}>
          Approve
        </button>
        <button type="button" className="btn btn-line btn-sm" onClick={() => onDecide(false)}>
          Decline
        </button>
      </div>
      <p>Nothing happens until you approve.</p>
    </section>
  );
}
