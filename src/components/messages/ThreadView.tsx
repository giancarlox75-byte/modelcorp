"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useState } from "react";
import type { SendState } from "@/app/app/messages/actions";
import { Photos, SiteUpload } from "@/components/jobsite/kit";

export interface ThreadMessage {
  id: string;
  body: string;
  created_at: string;
  sender_id: string;
  sender_name: string | null;
  sender_role: string | null;
  attachment_paths?: string[];
}

const ROLE: Record<string, string> = { owner: "Model Corp.", admin: "Model Corp.", consultant: "Model Corp.", contractor: "Contractor", customer: "Homeowner" };

function day(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  const y = new Date(Date.now() - 86400_000);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === today.getFullYear() ? undefined : "numeric" });
}

export function ThreadView({
  me,
  projectId,
  messages,
  send,
  placeholder,
  urls = {},
  readBy = [],
  uploadFolder,
  internal = false,
}: {
  me: string;
  projectId: string;
  messages: ThreadMessage[];
  send: (s: SendState, f: FormData) => Promise<SendState>;
  placeholder: string;
  urls?: Record<string, string>;
  readBy?: { user_id: string; name: string | null; last_read_at: string }[];
  uploadFolder?: string;
  internal?: boolean;
}) {
  const [uploadKey, setUploadKey] = useState(0);
  const [attach, setAttach] = useState(false);
  const lastMine = [...messages].reverse().find((m) => m.sender_id === me);
  const seenBy = lastMine ? readBy.filter((r) => r.last_read_at >= lastMine.created_at).map((r) => r.name?.split(" ")[0] ?? "Someone") : [];
  const router = useRouter();
  const [state, action, pending] = useActionState(send, undefined);
  const form = useRef<HTMLFormElement>(null);
  const end = useRef<HTMLDivElement>(null);

  // Clear the box after a successful send.
  useEffect(() => {
    if (state?.ok) {
      form.current?.reset();
      setUploadKey((k) => k + 1);
      setAttach(false);
    }
  }, [state]);
  useEffect(() => end.current?.scrollIntoView({ block: "end" }), [messages.length]);

  // Live: refresh when a message lands on this project (the read policy limits what arrives),
  // and when the tab comes back into focus.
  useEffect(() => {
    const supabase = createClient();
    const ch = supabase
      .channel(`messages:${projectId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `project_id=eq.${projectId}` }, () => router.refresh())
      .subscribe();
    const onFocus = () => router.refresh();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      supabase.removeChannel(ch);
    };
  }, [projectId, router]);

  let lastDay = "";
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-6 md:px-7">
        {messages.length === 0 && <p className="py-16 text-center text-[14px] text-white/40">No messages yet. Start the conversation below.</p>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          const d = day(m.created_at);
          const showDay = d !== lastDay;
          lastDay = d;
          return (
            <div key={m.id}>
              {showDay && <p suppressHydrationWarning className="my-5 text-center font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/30">{d}</p>}
              <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[78%] rounded-2xl px-4 py-2.5 ${mine ? "bg-white text-black" : "border border-line bg-ink-2"}`}>
                  {!mine && (
                    <p className="mb-1 text-[11.5px] text-white/50">
                      {m.sender_name ?? "Someone"} · {ROLE[m.sender_role ?? ""] ?? ""}
                    </p>
                  )}
                  {m.body !== "(attachment)" && <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed">{m.body}</p>}
                  {m.attachment_paths && m.attachment_paths.length > 0 && <Photos paths={m.attachment_paths} urls={urls} />}
                  <p suppressHydrationWarning className={`mt-1 text-right text-[10.5px] ${mine ? "text-black/45" : "text-white/35"}`}>
                    {new Date(m.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                    {m.id === lastMine?.id && seenBy.length > 0 && ` · Read by ${seenBy.join(", ")}`}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form ref={form} action={action} className={`border-t border-line p-4 md:p-5 ${internal ? "bg-amber-300/[0.03]" : ""}`}>
        {uploadFolder && attach && (
          <div className="mb-3">
            <SiteUpload key={uploadKey} projectId={projectId} userId={me} name="attachments" folder={uploadFolder} accept="image/*,application/pdf" label="Photo or file" max={10} />
          </div>
        )}
        <div className="flex items-end gap-3">
          <textarea
            name="body"
            rows={2}
            maxLength={8000}
            placeholder={placeholder}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                form.current?.requestSubmit();
              }
            }}
            className="min-h-[52px] w-full resize-y rounded-2xl border border-line-strong bg-transparent px-4 py-3 text-[15px] text-white outline-none placeholder:text-white/30 focus:border-white"
          />
          {uploadFolder && (
            <button type="button" onClick={() => setAttach((a) => !a)} aria-label="Attach photos or files" className={`grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full border text-[20px] ${attach ? "border-white text-white" : "border-line-strong text-white/60 hover:text-white"}`}>
              +
            </button>
          )}
          <button disabled={pending} className="h-[52px] shrink-0 rounded-full bg-white px-6 text-[14px] font-medium text-black disabled:opacity-40">
            {pending ? "Sending…" : "Send"}
          </button>
        </div>
        {state?.error && <p className="mt-2 text-[13px] text-red-300">{state.error}</p>}
        <p className="mt-2 hidden text-[11px] text-white/30 md:block">⌘/Ctrl + Enter to send</p>
      </form>
    </div>
  );
}
