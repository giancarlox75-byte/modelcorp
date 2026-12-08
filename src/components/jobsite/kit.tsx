"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { createClient } from "@/lib/supabase/client";
import type { JobState } from "@/app/app/jobsite/actions";
import { Button, Notice, Spinner } from "@/components/ui/form";

export const inputCls = "w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-[15px] outline-none transition focus:border-white/60 placeholder:text-white/30";

/** A form bound to a server action; shows errors and calls onDone after success. */
export function ActionForm({
  action,
  children,
  submit,
  onDone,
  className = "",
  submitVariant = "primary",
  successText,
}: {
  action: (s: JobState, f: FormData) => Promise<JobState>;
  children?: ReactNode;
  submit: ReactNode;
  onDone?: (s: JobState) => void;
  className?: string;
  submitVariant?: "primary" | "outline" | "ghost";
  successText?: string;
}) {
  const [state, run, pending] = useActionState<JobState, FormData>(action, undefined);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state?.ok) done.current?.(state);
  }, [state]);
  return (
    <form action={run} className={`space-y-4 ${className}`}>
      {children}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && successText && <Notice>{successText}</Notice>}
      <Button type="submit" variant={submitVariant} disabled={pending} className="h-11 w-full sm:w-auto">
        {pending && <Spinner />}
        {submit}
      </Button>
    </form>
  );
}

export function Label({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <span className="mb-1.5 block text-[13px] text-white/60">
      {children}
      {hint && <span className="ml-1.5 text-white/35">{hint}</span>}
    </span>
  );
}

/**
 * Photo and file upload to the project's jobsite folder. Uploaded storage
 * paths go in a hidden field (one per line) for the surrounding form.
 */
export function SiteUpload({ projectId, userId, name = "photos", accept = "image/*", label = "Add photos", initial = [], folder, max = 20, bucket = "project-media" }: { projectId: string; userId: string; name?: string; accept?: string; label?: string; initial?: string[]; /** Defaults to "site/<user id>". With an empty projectId the path starts at the folder. */ folder?: string; max?: number; bucket?: string }) {
  const [items, setItems] = useState<{ path: string; preview?: string; name: string }[]>(initial.map((p) => ({ path: p, name: p.split("/").pop() ?? p })));
  const [busy, setBusy] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setErr(null);
    const supabase = createClient();
    const list = [...files].slice(0, max - items.length);
    setBusy((b) => b + list.length);
    for (const f of list) {
      if (f.size > 25 * 1024 * 1024) {
        setErr(`${f.name} is over 25 MB.`);
        setBusy((b) => b - 1);
        continue;
      }
      const safe = f.name.toLowerCase().replace(/[^a-z0-9.]+/g, "-").slice(-60);
      const path = `${projectId ? projectId + "/" : ""}${folder ?? `site/${userId}`}/${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safe}`;
      const { error } = await supabase.storage.from(bucket).upload(path, f, { contentType: f.type || undefined, upsert: false });
      if (error) setErr(`Couldn't upload ${f.name}. Check your connection and try again.`);
      else setItems((it) => [...it, { path, name: f.name, preview: f.type.startsWith("image/") ? URL.createObjectURL(f) : undefined }]);
      setBusy((b) => b - 1);
    }
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <textarea name={name} value={items.map((i) => i.path).join("\n")} readOnly hidden />
      <div className="flex flex-wrap gap-2">
        {items.map((i) => (
          <div key={i.path} className="relative">
            {i.preview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={i.preview} alt="" className="h-16 w-16 rounded-lg object-cover" />
            ) : (
              <span className="grid h-16 w-28 place-items-center truncate rounded-lg border border-white/15 px-2 text-[11px] text-white/60">{i.name}</span>
            )}
            <button type="button" onClick={() => setItems((it) => it.filter((x) => x.path !== i.path))} className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] text-black" aria-label="Remove">
              ×
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={items.length >= max}
          className="grid h-16 min-w-16 place-items-center rounded-lg border border-dashed border-white/25 px-3 text-[12px] text-white/60 hover:border-white/60 hover:text-white disabled:opacity-40"
        >
          {busy ? <Spinner /> : `+ ${label}`}
        </button>
      </div>
      <input ref={input} type="file" accept={accept} multiple={max > 1} capture={accept === "image/*" ? "environment" : undefined} className="hidden" onChange={(e) => onFiles(e.target.files)} />
      {err && <p className="mt-2 text-[12.5px] text-red-300">{err}</p>}
    </div>
  );
}

/** Thumbnails for stored photos, from signed URLs prepared on the server. */
export function Photos({ paths, urls }: { paths: string[]; urls: Record<string, string> }) {
  const shown = paths.filter((p) => urls[p]);
  if (!shown.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {shown.map((p) =>
        /\.(jpe?g|png|webp|gif|heic)$/i.test(p) ? (
          <a key={p} href={urls[p]} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={urls[p]} alt="" className="h-20 w-20 rounded-lg object-cover" loading="lazy" />
          </a>
        ) : (
          <a key={p} href={urls[p]} target="_blank" rel="noreferrer" className="rounded-lg border border-white/15 px-3 py-2 text-[12px] text-white/70 hover:text-white">
            {p.split("/").pop()?.replace(/^\d+-[a-z0-9]+-/, "")}
          </a>
        ),
      )}
    </div>
  );
}

/** `base` is the URL the tab key is appended to, e.g. "/app/jobs/123?tab=". (A string, not a function: server pages render this client component.) */
export function Tabs({ tabs, current, base }: { tabs: { k: string; l: string; badge?: number }[]; current: string; base: string }) {
  return (
    <div className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <div className="flex w-max gap-1 rounded-full border border-white/10 p-1">
        {tabs.map((t) => (
          <Link key={t.k} href={`${base}${t.k}`} scroll={false} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[13.5px] transition ${current === t.k ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>
            {t.l}
            {t.badge ? <span className={`rounded-full px-1.5 font-mono text-[10px] ${current === t.k ? "bg-black text-white" : "bg-white/15 text-white"}`}>{t.badge}</span> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
