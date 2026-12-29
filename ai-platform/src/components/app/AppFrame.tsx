"use client";

import { useEffect, useRef } from "react";
import { loadApp, saveApp } from "@/lib/platform/business-actions";

/** Runs a small app inside ModelCorp. What it saves is shared by the workspace. */
export function AppFrame({ id, title, html }: { id: string; title: string; html: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    const go: Record<string, (d: unknown) => Promise<unknown>> = {
      load: () => loadApp(id),
      save: (d) => saveApp(id, JSON.stringify(d ?? null)),
      send: async () => {
        throw new Error("Sending works once the app is online.");
      },
    };
    const hear = async (e: MessageEvent) => {
      const w = frame.current?.contentWindow;
      if (!w || e.source !== w || typeof e.data?.mc !== "number" || !Object.hasOwn(go, e.data.what)) return;
      const answer: { mc: number; value?: unknown; error?: string } = { mc: e.data.mc };
      try {
        const v = (await go[e.data.what](e.data.data)) as { error?: string; value?: unknown };
        if (v?.error) answer.error = v.error;
        else answer.value = v?.value;
      } catch (x) {
        answer.error = x instanceof Error ? x.message : "That didn't work.";
      }
      w.postMessage(answer, "*");
    };
    addEventListener("message", hear);
    // Only now, so the app's first question is never missed.
    if (frame.current) frame.current.srcdoc = html;
    return () => removeEventListener("message", hear);
  }, [id, html]);
  return <iframe ref={frame} sandbox="allow-scripts allow-forms" title={title} className="doc-frame" />;
}
