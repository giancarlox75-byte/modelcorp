"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { track } from "@/lib/analytics";

const asks = ["Build me a business", "Find what my business is missing", "Research my competitors", "Build me a website", "Organize my customers", "Review my expenses"];

/** What the visitor types waits in their own browser and is ready in their first chat. */
export function AskBox({ location, examples }: { location: string; examples?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const go = () => {
    const ask = text.trim();
    try {
      if (ask) localStorage.setItem("mc-ask", ask);
    } catch {}
    track("ask_submit", { location, typed: Boolean(ask) });
    router.push("/signup");
  };
  return (
    <form
      className="ask"
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <div className="ask-box">
        <label className="sr" htmlFor={`ask-${location}`}>
          What do you want done?
        </label>
        <textarea
          id={`ask-${location}`}
          ref={box}
          rows={2}
          maxLength={4000}
          placeholder="What do you want done?"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            go();
          }}
        />
        <button type="submit" className="btn btn-solid">
          Start free
        </button>
      </div>
      {examples && (
        <ul className="asks" aria-label="Examples">
          {asks.map((a) => (
            <li key={a}>
              <button
                type="button"
                onClick={() => {
                  setText(`${a}.`);
                  box.current?.focus();
                }}
              >
                {a}
              </button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
