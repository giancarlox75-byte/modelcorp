"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { aiModels } from "@/config/models";
import { track } from "@/lib/analytics";
import { ModelPicker } from "./ModelPicker";

const asks = ["Build me a business", "Find what my business is missing", "Research my competitors", "Build me a website", "Organize my customers", "Review my expenses"];

const PLACEHOLDER = "What do you want done?";
const hints = ["chase my late invoices", "plan my product launch", "find what my business is missing", "write to customers who went quiet", "compare my competitors' prices"];

/** Types example requests into the empty box, one after another. */
function useTyping(box: React.RefObject<HTMLTextAreaElement | null>, on: boolean) {
  useEffect(() => {
    const el = box.current!;
    if (!on) return void (el.placeholder = PLACEHOLDER);
    let i = 0;
    let n = 0;
    let t: ReturnType<typeof setTimeout>;
    const step = () => {
      const hint = hints[i];
      el.placeholder = `Ask ModelCorp to ${hint.slice(0, n)}`;
      if (n++ < hint.length) return void (t = setTimeout(step, 48));
      n = 0;
      i = (i + 1) % hints.length;
      t = setTimeout(step, 2600);
    };
    t = setTimeout(step, 1200);
    return () => clearTimeout(t);
  }, [box, on]);
}

/** What the visitor types waits in their own browser and is ready in their first chat. */
export function AskBox({ location, examples, typing = false }: { location: string; examples?: boolean; typing?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useTyping(box, typing);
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
          placeholder={PLACEHOLDER}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            go();
          }}
        />
        <div className="ask-row">
          <ModelPicker options={aiModels} />
          <button type="submit" className="btn btn-solid">
            Start free
          </button>
        </div>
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
