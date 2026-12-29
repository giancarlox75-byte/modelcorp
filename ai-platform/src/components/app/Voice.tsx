"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

type Heard = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Ear = { lang: string; continuous: boolean; interimResults: boolean; onresult: (e: Heard) => void; onerror: (e: { error: string }) => void; onend: () => void; start: () => void; stop: () => void; abort: () => void };

/** Talk instead of typing. The browser (or the company behind it) turns speech into words. We only get the words. */
export function Talk({ text, setText, onError }: { text: string; setText: (s: string) => void; onError: (s: string) => void }) {
  const [able, setAble] = useState(false);
  const [on, setOn] = useState(false);
  const ear = useRef<Ear | null>(null);
  const make = () => (window as unknown as Record<string, new () => Ear>).SpeechRecognition ?? (window as unknown as Record<string, new () => Ear>).webkitSpeechRecognition;
  useEffect(() => {
    setAble(Boolean(make()));
    return () => ear.current?.abort();
  }, []);
  if (!able) return null;
  const start = () => {
    const Listen = make();
    const r = (ear.current = new Listen());
    const before = text.trim();
    r.lang = navigator.language;
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => setText([before, Array.from(e.results, (x) => x[0].transcript).join("").trim()].filter(Boolean).join(" "));
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") onError("Your browser is blocking the microphone. Allow it for this site, then try again.");
      else if (e.error !== "aborted" && e.error !== "no-speech") onError("We couldn't hear you. Try again, or type.");
    };
    r.onend = () => setOn(false);
    try {
      r.start();
      setOn(true);
    } catch {
      onError("The microphone couldn't be started. Try again, or type.");
    }
  };
  return (
    <button type="button" className="tool" aria-label={on ? "Stop listening" : "Talk instead of typing"} aria-pressed={on} onClick={() => (on ? ear.current?.stop() : start())}>
      <Icon name="mic" />
    </button>
  );
}

/** Reads an answer out loud with the device's own voice. */
export function ReadAloud({ text }: { text: string }) {
  const [able, setAble] = useState(false);
  const [on, setOn] = useState(false);
  useEffect(() => {
    setAble("speechSynthesis" in window);
    return () => window.speechSynthesis?.cancel();
  }, []);
  if (!able || !text.trim()) return null;
  return (
    <button
      type="button"
      className="read-aloud"
      onClick={() => {
        speechSynthesis.cancel();
        if (on) return setOn(false);
        const u = new SpeechSynthesisUtterance(text.replace(/```[\s\S]*?```/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_#`>|]+/g, " ").slice(0, 8000));
        u.onend = u.onerror = () => setOn(false);
        speechSynthesis.speak(u);
        setOn(true);
      }}
    >
      {on ? "Stop reading" : "Read aloud"}
    </button>
  );
}
