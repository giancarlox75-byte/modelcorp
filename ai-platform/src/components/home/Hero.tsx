"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { getPlan, usd } from "@/config/plans";
import { TRY_LENGTH, TRY_MESSAGES } from "@/config/try";
import { track } from "@/lib/analytics";
import { AuthForm } from "../AuthForm";
import { Engraving } from "../Engraving";
import { Offers } from "./Offers";

const Md = lazy(() => import("../app/Md").then((m) => ({ default: m.Md })));

const asks = ["Write a quote for a customer", "Plan my new business", "Write my website", "Find what my business is missing"];
const next = ["Make it shorter", "Give me another version", "What should I do next?"];
const KEY = "mc-talk";
type Turn = { role: "user" | "assistant"; text: string };
type Gate = "visitor" | "address" | "budget";

const free = getPlan("starter")!;
const pro = getPlan("pro")!;
const why: Record<Gate, [string, string]> = {
  visitor: ["Keep going. It's free.", "Open an account and this chat comes with you."],
  address: ["Open a free account to continue.", "That's all the free messages for today from your connection."],
  budget: ["Open a free account to continue.", "Today's free messages have all been used."],
};

/** The whole home page: a chat that works before you have an account, and carries on in it afterwards. */
export function Hero() {
  const router = useRouter();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [left, setLeft] = useState(TRY_MESSAGES);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [gate, setGate] = useState<Gate | null>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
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
    const r = room.current;
    if (r && stick.current) r.scrollTop = r.scrollHeight;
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
    stick.current = true;
    if (!before.length) scrollTo(0, 0);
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

  const signUp = gate && (
    <div className="gate">
      <h2>{why[gate][0]}</h2>
      <p>
        {why[gate][1]} You get {free.limits.credits} credits a month and pay nothing. If you need more later, {pro.name} is {usd(pro.price.monthly)} a month.
      </p>
      <AuthForm mode="signup" quick />
      <p className="small">
        By creating an account you agree to the <Link href="/terms" className="textlink">terms</Link> and <Link href="/privacy" className="textlink">privacy policy</Link>. Have one already? <Link href="/login" className="textlink">Sign in</Link>
      </p>
    </div>
  );
  const last = turns.at(-1);

  return (
    <>
      <section className="hero" data-talking={talking || undefined}>
        <Engraving paused={talking} />
        <div className="wrap">
          <h1 className={talking ? "sr" : undefined}>
            Say what you want done. <span>ModelCorp does it.</span>
          </h1>
          {!talking && <p className="hero-line">Quotes, emails, plans and websites, in one chat. Try it now. No account needed.</p>}

          <div className="room">
            {talking && (
              <header className="room-head">
                <Face />
                <p>
                  <b>ModelCorp</b>
                  <span>{busy ? "Writing to you" : "AI assistant"}</span>
                </p>
                <p className="room-left">
                  {left} of {TRY_MESSAGES} free messages left
                  <span aria-hidden>
                    {Array.from({ length: TRY_MESSAGES }, (_, i) => (
                      <i key={i} data-on={i < left || undefined} />
                    ))}
                  </span>
                </p>
              </header>
            )}
            {talking && (
              <div
                className="room-scroll"
                ref={room}
                tabIndex={0}
                role="region"
                aria-label="Conversation"
                onScroll={(e) => {
                  const r = e.currentTarget;
                  stick.current = r.scrollHeight - r.scrollTop - r.clientHeight < 90;
                }}
              >
                <ol className="talk">
                  {turns.map((t, i) => (
                    <li key={i} className={`talk-${t.role}`}>
                      <span className="sr">{t.role === "user" ? "You" : "ModelCorp"}</span>
                      {t.role === "assistant" && <Face />}
                      <div className="bubble">
                        {t.role === "user" ? (
                          t.text
                        ) : (
                          <Suspense fallback={<p>{t.text}</p>}>
                            <Md>{t.text}</Md>
                          </Suspense>
                        )}
                      </div>
                    </li>
                  ))}
                  {busy && last?.role === "user" && (
                    <li className="talk-assistant" aria-hidden>
                      <Face />
                      <div className="bubble typing">
                        <i />
                        <i />
                        <i />
                      </div>
                    </li>
                  )}
                  {signUp && (
                    <li className="talk-assistant">
                      <Face />
                      {signUp}
                    </li>
                  )}
                </ol>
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
              </div>
            )}
            <p className="sr talk-state" role="status">
              {busy ? (last?.role === "user" ? "Thinking" : "Writing") : ""}
            </p>

            <div className="ask" hidden={Boolean(gate && talking)}>
              {gate ? (
                !talking && signUp
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (text.trim()) void send(text);
                    else box.current?.focus();
                  }}
                >
                  {error && (
                    <p className="ask-error" role="alert">
                      {error}
                    </p>
                  )}
                  <div className="ask-box">
                    <label className="sr" htmlFor="ask-hero">
                      What do you want done?
                    </label>
                    <textarea
                      id="ask-hero"
                      ref={box}
                      rows={1}
                      maxLength={TRY_LENGTH}
                      placeholder={talking ? "Message ModelCorp" : "What do you want done?"}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
                        e.preventDefault();
                        void send(text);
                      }}
                    />
                    <button type="submit" className="btn btn-solid" disabled={busy} aria-label="Send">
                      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                        <path d="M9 16V3M3 8.5 9 2.5l6 6" />
                      </svg>
                    </button>
                  </div>
                  <p className="ask-note">
                    {talking ? "An AI answers, and it can be wrong." : `${TRY_MESSAGES} free messages, then a free account. An AI answers.`} <Link href="/privacy#trying">What we keep</Link>
                  </p>
                </form>
              )}
            </div>
          </div>

          {!talking && !gate && (
            <ul className="asks" aria-label="Examples">
              {asks.map((a) => (
                <li key={a}>
                  <button type="button" onClick={() => start(`${a}: `)}>
                    {a}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <Offers onAsk={gate ? undefined : start} />
    </>
  );
}

/** ModelCorp's picture in the chat. */
const Face = () => (
  <span className="face" aria-hidden>
    m
  </span>
);
