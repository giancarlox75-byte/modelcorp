"use client";

import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { Result } from "@/lib/platform/actions";

export function Submit({ children, kind = "line", wait = "Working", disabled }: { children: ReactNode; kind?: "solid" | "line" | "text"; wait?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={kind === "text" ? "textbtn" : `btn btn-${kind} btn-sm`} disabled={pending || disabled}>
      {pending ? wait : children}
    </button>
  );
}

/** A form whose action reports back in words. */
export function Form({ action, children, className }: { action: (s: Result, f: FormData) => Promise<Result>; children: ReactNode; className?: string }) {
  const [state, run] = useActionState(action, undefined);
  // React empties a form once its action has run. After an error, keep what was typed.
  // (React ignores its own onReset while it does that, so this listens directly.)
  const form = useRef<HTMLFormElement>(null);
  const failed = useRef(false);
  failed.current = Boolean(state?.error);
  useEffect(() => {
    const f = form.current!;
    const keep = (e: Event) => failed.current && e.preventDefault();
    f.addEventListener("reset", keep);
    return () => f.removeEventListener("reset", keep);
  }, []);
  return (
    <form action={run} className={className} ref={form}>
      {children}
      {state && (
        <p className="form-note" role={state.error ? "alert" : "status"}>
          {state.error ?? state.ok}
        </p>
      )}
    </form>
  );
}

/** Asks once more, in place, before something that can't be undone. */
export function Confirm({ action, fields, children, sure }: { action: (f: FormData) => Promise<void>; fields: Record<string, string>; children: ReactNode; sure: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className="textbtn" onClick={() => setAsking(true)}>
        {children}
      </button>
    );
  return (
    <form action={action} className="confirm">
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <span>{sure}</span>
      <Submit kind="text">{children}</Submit>
      <button type="button" className="textbtn" onClick={() => setAsking(false)}>
        Keep
      </button>
    </form>
  );
}

export function Print({ children = "Print or save as PDF" }: { children?: ReactNode }) {
  return (
    <button type="button" className="btn btn-line btn-sm" onClick={() => print()}>
      {children}
    </button>
  );
}

export function Copy({ text, children = "Copy" }: { text: string; children?: ReactNode }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-line btn-sm"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      {done ? "Copied" : children}
    </button>
  );
}

export function Download({ name, text, type }: { name: string; text: string; type: string }) {
  return (
    <button
      type="button"
      className="btn btn-line btn-sm"
      onClick={() => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type }));
        a.download = name;
        a.click();
        URL.revokeObjectURL(a.href);
      }}
    >
      Download
    </button>
  );
}
