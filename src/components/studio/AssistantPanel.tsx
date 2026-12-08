"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DesignScene } from "@/lib/design/types";

type Turn = { role: "user" | "assistant"; text: string; changes?: string[]; error?: boolean };

// Minimal typing for the Web Speech API (not in the DOM lib everywhere).
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
const getRecognition = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

const SUGGESTIONS: Record<string, string[]> = {
  bathroom: ["Make it a spa bathroom with warm wood and brushed gold", "Swap the tub for a bigger walk-in shower", "What does this cost right now?"],
  kitchen: ["Navy shaker cabinets with marble counters", "Add an island with seating", "What does this cost right now?"],
  default: ["Paint the walls a warm white", "Add recessed lighting", "What does this cost right now?"],
};

export function AssistantPanel({
  projectId,
  scene,
  selectedId,
  enabled,
  onScene,
  onClose,
}: {
  projectId: string;
  scene: DesignScene;
  selectedId: string | null;
  enabled: boolean;
  onScene: (s: DesignScene) => void;
  onClose: () => void;
}) {
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(true);
  const [voiceOk, setVoiceOk] = useState(false);
  const recRef = useRef<Recognition | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef(scene);
  sceneRef.current = scene;

  useEffect(() => setVoiceOk(!!getRecognition()), []);
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, busy]);
  useEffect(() => () => {
    recRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  const say = useCallback(
    (t: string) => {
      if (!speak || typeof window === "undefined" || !window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.rate = 1.03;
      window.speechSynthesis.speak(u);
    },
    [speak],
  );

  const send = useCallback(
    async (message: string) => {
      const m = message.trim();
      if (!m || busy) return;
      setText("");
      const history = turns.filter((t) => !t.error).map(({ role, text }) => ({ role, text }));
      setTurns((t) => [...t, { role: "user", text: m }]);
      setBusy(true);
      try {
        const res = await fetch(`/api/projects/${projectId}/assistant`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scene: sceneRef.current, message: m, history, selectedId }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.code === "not_configured" ? "The AI assistant isn't connected yet. Add ANTHROPIC_API_KEY to the server environment." : (data.error ?? "Something went wrong."));
        if (data.changes?.length) onScene(data.scene as DesignScene);
        setTurns((t) => [...t, { role: "assistant", text: data.reply, changes: data.changes }]);
        say(data.reply);
      } catch (e) {
        setTurns((t) => [...t, { role: "assistant", text: e instanceof Error ? e.message : "Something went wrong.", error: true }]);
      } finally {
        setBusy(false);
      }
    },
    [busy, turns, projectId, selectedId, onScene, say],
  );

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const R = getRecognition();
    if (!R) return;
    window.speechSynthesis?.cancel();
    const rec = new R();
    rec.lang = "en-US";
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = "";
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interim += r[0].transcript;
      }
      setText(finalText + interim);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed") setTurns((t) => [...t, { role: "assistant", text: "Microphone access is blocked. Allow it in the browser to talk to the assistant.", error: true }]);
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
      if (finalText.trim()) void send(finalText);
    };
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  const ideas = SUGGESTIONS[scene.room.type] ?? SUGGESTIONS.default;

  return (
    <div className="flex h-full max-h-[min(640px,80vh)] w-full flex-col overflow-hidden rounded-2xl border border-white/10 bg-ink-2/95 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
        <div>
          <p className="text-[14px] font-medium">Design assistant</p>
          <p className="text-[11.5px] text-white/40">Talk or type. It edits the room for you.</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setSpeak((s) => !s);
              window.speechSynthesis?.cancel();
            }}
            className={`rounded-full px-2.5 py-1 text-[11.5px] ${speak ? "bg-white/10 text-white" : "text-white/40 hover:text-white"}`}
            aria-pressed={speak}
            title="Read replies aloud"
          >
            {speak ? "Voice on" : "Voice off"}
          </button>
          <button type="button" onClick={onClose} className="grid h-8 w-8 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white" aria-label="Close assistant">
            ✕
          </button>
        </div>
      </div>

      <div ref={listRef} className="min-h-[160px] flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {!enabled && <p className="rounded-xl border border-amber-300/30 bg-amber-300/[0.06] px-3 py-2 text-[12.5px] text-amber-100">The AI assistant isn&apos;t connected yet. Add ANTHROPIC_API_KEY to the server environment to turn it on.</p>}
        {turns.length === 0 && enabled && (
          <div className="space-y-2">
            <p className="text-[13px] text-white/50">Try:</p>
            {ideas.map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="block w-full rounded-xl border border-white/10 px-3 py-2 text-left text-[13px] text-white/75 hover:border-white/30 hover:text-white">
                {s}
              </button>
            ))}
          </div>
        )}
        {turns.map((t, i) => (
          <div key={i} className={t.role === "user" ? "flex justify-end" : ""}>
            <div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${t.role === "user" ? "bg-white text-black" : t.error ? "border border-red-400/30 text-red-200" : "bg-white/[0.06] text-white/90"}`}>
              {t.text}
              {t.changes && t.changes.length > 0 && (
                <ul className="mt-2 space-y-0.5 border-t border-white/10 pt-2 text-[11.5px] text-white/45">
                  {t.changes.map((c, j) => (
                    <li key={j}>✓ {c}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
        {busy && <p className="animate-pulse text-[12.5px] text-white/40">Working on it…</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send(text);
        }}
        className="flex items-end gap-2 border-t border-white/10 p-3"
      >
        {voiceOk && (
          <button
            type="button"
            onClick={toggleMic}
            disabled={!enabled || busy}
            aria-pressed={listening}
            aria-label={listening ? "Stop listening" : "Talk to the assistant"}
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition ${listening ? "animate-pulse bg-red-500 text-white" : "bg-white/10 text-white hover:bg-white/20"} disabled:opacity-40`}
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
        )}
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(text);
            }
          }}
          rows={1}
          disabled={!enabled}
          placeholder={listening ? "Listening…" : "Say or type a change…"}
          className="max-h-28 min-h-10 flex-1 resize-none rounded-2xl border border-white/15 bg-black px-3.5 py-2.5 text-[13.5px] outline-none focus:border-white/50 disabled:opacity-50"
        />
        <button type="submit" disabled={!enabled || busy || !text.trim()} className="h-10 shrink-0 rounded-full bg-white px-4 text-[13px] font-medium text-black disabled:opacity-40">
          Send
        </button>
      </form>
      <p className="px-4 pb-3 text-[10.5px] leading-snug text-white/30">AI suggestions are a starting point, not a construction plan. Prices are preliminary until the contractor&apos;s quote.</p>
    </div>
  );
}
