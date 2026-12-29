"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { getPlan, usd } from "@/config/plans";
import { TRY_LENGTH, TRY_MESSAGES } from "@/config/try";
import { track } from "@/lib/analytics";
import { AuthForm } from "../AuthForm";
import { hues, Icon, type IconName } from "../app/Icon";
import { SideFrame, type SideLink } from "../app/Side";
import { Film } from "./Film";
import { Talk } from "../app/Voice";
import { Working } from "../app/Working";
import { Offers } from "./Offers";

const Md = lazy(() => import("../app/Md").then((m) => ({ default: m.Md })));

const asks: [string, IconName][] = [["Write a quote for a customer", "money"], ["Plan my new business", "today"], ["Write my website", "projects"], ["Find what my business is missing", "checkup"]];
const next = ["Make it shorter", "Give me another version", "What should I do next?"];
const KEY = "mc-talk";
type Turn = { role: "user" | "assistant"; text: string };
/** Why the sign-up card shows. The first three end the free chat. The last two only answer a button. */
type Gate = "visitor" | "address" | "budget" | "chats" | "files";
const ended = (g: Gate | null) => g === "visitor" || g === "address" || g === "budget";

/** What the app has once you're in. Until then, each explains itself. */
const links: SideLink[] = [
  ["Customers and money", "/platform/office", "customers"],
  ["Projects", "/platform/workspace", "projects"],
  ["Documents", "/platform/studio", "documents"],
  ["Connections", "/platform/connect", "connections"],
  ["Research", "/platform/research", "research"],
  ["Specialists", "/platform/agents", "activity"],
];
const more = [["Pricing", "/pricing"], ["Videos", "/videos"], ["How it works", "/platform"], ["Help", "/help"], ["Security", "/security"], ["Privacy", "/privacy"], ["Terms", "/terms"]];

const free = getPlan("starter")!;
const pro = getPlan("pro")!;
const why: Record<Gate, [string, string]> = {
  visitor: ["Keep going. It's free.", "Open an account and this chat comes with you."],
  address: ["Open a free account to continue.", "That's all the free messages for today from your connection."],
  budget: ["Open a free account to continue.", "Today's free messages have all been used."],
  chats: ["Keep more than one chat with a free account.", "This one comes with you."],
  files: ["Add files with a free account.", "ModelCorp reads PDFs, photos, Word, Excel and CSV files."],
};

/** The front page is the app: a chat that works before you have an account, and carries on in it afterwards. */
export function Start() {
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [left, setLeft] = useState(TRY_MESSAGES);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [gate, setGate] = useState<Gate | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const near = useRef(true);
  const talking = turns.length > 0;

  // Reloading the page keeps the conversation. Closing the tab forgets it here.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { turns: Turn[]; left: number } | null;
      if (!saved?.turns.length) return;
      setTurns(saved.turns);
      setLeft(saved.left);
      if (saved.left < 1) setGate("visitor");
    } catch {}
  }, []);

  // Follow the conversation, unless they scrolled up to read.
  useEffect(() => {
    const on = () => (near.current = innerHeight + scrollY > document.documentElement.scrollHeight - 160);
    addEventListener("scroll", on, { passive: true });
    return () => removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    if (near.current && (turns.length || gate)) scrollTo(0, document.documentElement.scrollHeight);
  }, [turns, gate, busy]);

  /** Not possible here: keep the words in this browser, ready for their first chat. */
  const keep = (ask: string) => {
    try {
      localStorage.setItem("mc-ask", ask);
    } catch {}
  };

  const send = async (ask: string) => {
    ask = ask.trim();
    if (!ask || busy) return;
    const before = turns;
    const undo = (message: string) => {
      setTurns(before);
      setText(ask);
      setError(message);
    };
    setError("");
    setText("");
    setBusy(true);
    setTurns([...before, { role: "user", text: ask }]);
    track("ask_submit", { turn: before.length / 2 + 1 });
    near.current = true;
    if (!ended(gate)) setGate(null);
    try {
      const r = await fetch("/api/try", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: ask }) });
      if (!r.ok || !r.body) {
        const { reason, error: message } = (await r.json().catch(() => ({}))) as { reason?: string; error?: string };
        if (reason === "off" || reason === "account") {
          keep(ask);
          return router.push(reason === "off" ? "/signup" : "/app");
        }
        if (r.status === 429) {
          keep(ask);
          setTurns(before);
          return setGate(reason as Gate);
        }
        return undo(message || "Something went wrong. Try again.");
      }
      const now = Number(r.headers.get("X-Left"));
      const reader = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let said = "";
      for (let x = await reader.read(); !x.done; x = await reader.read()) {
        said += x.value;
        setTurns([...before, { role: "user", text: ask }, { role: "assistant", text: said }]);
      }
      setLeft(now);
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ turns: [...before, { role: "user", text: ask }, { role: "assistant", text: said }], left: now }));
      } catch {}
      if (now < 1) {
        setGate("visitor");
        track("try_finished", {});
      } else if (matchMedia("(pointer: fine)").matches) requestAnimationFrame(() => box.current?.focus({ preventScroll: true }));
    } catch {
      undo("The connection dropped. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const start = (words: string) => {
    setText(words);
    box.current?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const offer = (g: Gate) => {
    near.current = true;
    if (!ended(gate)) setGate(g);
  };

  const signUp = gate && (
    <section className="gate" aria-label="Create a free account">
      <h2>{why[gate][0]}</h2>
      <p>
        {why[gate][1]} You get {free.limits.credits} credits a month and pay nothing. If you need more later, {pro.name} is {usd(pro.price.monthly)} a month.
      </p>
      <AuthForm mode="signup" quick />
      <p className="small">
        By creating an account you agree to the <Link href="/terms" className="textlink">terms</Link> and <Link href="/privacy" className="textlink">privacy policy</Link>. Have one already? <Link href="/login" className="textlink">Sign in</Link>
      </p>
      {!ended(gate) && (
        <button type="button" className="textbtn" onClick={() => setGate(null)}>
          Not now
        </button>
      )}
    </section>
  );
  const last = turns.at(-1);

  const composer = (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) void send(text);
        else box.current?.focus();
      }}
    >
      {error && (
        <p className="composer-note" role="alert">
          {error}
        </p>
      )}
      <div className="composer-box">
        <label className="sr" htmlFor="ask">
          What do you want done?
        </label>
        <textarea
          id="ask"
          ref={box}
          rows={2}
          maxLength={TRY_LENGTH}
          placeholder={talking ? "Reply" : "Ask, or describe what you want done"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void send(text);
          }}
        />
        <div className="composer-row">
          <div className="composer-tools">
            <button type="button" className="tool" aria-label="Add files" onClick={() => offer("files")}>
              <Icon name="chat" />
            </button>
            <Talk text={text} setText={setText} onError={setError} />
            <span className="free-left">
              {left} of {TRY_MESSAGES} free messages left
            </span>
          </div>
          <button type="submit" className="go" disabled={busy} aria-label="Send">
            <Icon name="up" />
          </button>
        </div>
      </div>
      <p className="composer-foot">
        An AI answers, and it can be wrong. <Link href="/privacy#trying">What we keep</Link>
      </p>
    </form>
  );

  return (
    <div className="app">
      <SideFrame
        home="/"
        start={(close) => (
          <button
            type="button"
            className="side-new"
            onClick={() => {
              close();
              if (talking) offer("chats");
              else box.current?.focus();
            }}
          >
            <Icon name="chat" />
            New chat
          </button>
        )}
        links={links}
        chats={
          talking ? (
            <a href="#main" aria-current="page">
              <span>{turns[0].text}</span>
            </a>
          ) : (
            <p>Your chats will be listed here.</p>
          )
        }
      >
        <nav aria-label="About ModelCorp" className="side-more">
          {more.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
        </nav>
        <div className="side-join">
          <Link href="/signup" className="btn btn-solid btn-sm" onClick={() => track("cta_click", { cta: "get_started", location: "side" })}>
            Create free account
          </Link>
          <Link href="/login" className="btn btn-line btn-sm">
            Sign in
          </Link>
        </div>
      </SideFrame>

      <main id="main" className="app-main">
        {talking ? (
          <>
            <div className="chat-bar">
              <b>{turns[0].text}</b>
              <Link href="/signup">Save this chat</Link>
            </div>
            <div className="chat">
              <h1 className="sr">Your chat with ModelCorp</h1>
              <ol className="turns">
                {turns.map((t, i) => (
                  <li key={i} className={`turn turn-${t.role}`}>
                    <span className="sr">{t.role === "user" ? "You" : "ModelCorp"}</span>
                    {t.role === "user" ? (
                      <p className="said">{t.text}</p>
                    ) : (
                      <Suspense fallback={<p>{t.text}</p>}>
                        <Md>{t.text}</Md>
                      </Suspense>
                    )}
                  </li>
                ))}
              </ol>
              <Working on={busy}>{busy ? (last?.role === "user" ? "Thinking" : "Writing") : ""}</Working>
              {!busy && !gate && last?.role === "assistant" && last.text.length > 240 && (
                <ul className="asks" aria-label="Quick replies">
                  {next.map((n) => (
                    <li key={n}>
                      <button type="button" onClick={() => void send(n)}>
                        {n}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {signUp}
              {!ended(gate) && composer}
            </div>
          </>
        ) : (
          <div className="start">
            <div className="newchat">
              <h1>
                Say what you want done. <span>ModelCorp does it.</span>
              </h1>
              {signUp}
              {!ended(gate) && composer}
              {!gate && (
                <ul className="asks" aria-label="Examples">
                  {asks.map(([a, icon]) => (
                    <li key={a}>
                      <button type="button" onClick={() => start(`${a}: `)}>
                        <span style={{ color: hues[icon] }}>
                          <Icon name={icon} />
                        </span>
                        {a}
                      </button>
                    </li>
                  ))}
                  <li>
                    <Film />
                  </li>
                </ul>
              )}
            </div>
            <Offers onAsk={ended(gate) ? undefined : start} />
          </div>
        )}
      </main>
    </div>
  );
}
