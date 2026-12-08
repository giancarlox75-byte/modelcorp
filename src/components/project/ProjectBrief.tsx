"use client";

import { useActionState, useState } from "react";
import { runProjectBrief, type BriefState } from "@/app/app/projects/[id]/brief/actions";
import { Spinner } from "@/components/ui/form";

const HEALTH: Record<string, { l: string; cls: string }> = {
  on_track: { l: "On track", cls: "bg-white text-black" },
  needs_attention: { l: "Needs attention", cls: "border border-amber-200/50 text-amber-100" },
  at_risk: { l: "At risk", cls: "border border-red-300/60 text-red-200" },
};

export function ProjectBrief({ projectId }: { projectId: string }) {
  const [state, run, pending] = useActionState<BriefState, FormData>(runProjectBrief.bind(null, projectId), undefined);
  const [copied, setCopied] = useState(false);
  const b = state?.brief;
  return (
    <div>
      <form action={run} className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-md text-[12.5px] text-white/45">A summary, risks and next steps written from this project&apos;s records. Suggestions only: it can&apos;t approve, pay, schedule or change anything.</p>
        <button disabled={pending} className="inline-flex h-10 items-center gap-2 rounded-full border border-line-strong px-4 text-[13px] text-white/80 hover:border-white hover:text-white disabled:opacity-50">
          {pending && <Spinner />}
          {b ? "Refresh brief" : "Write brief"}
        </button>
      </form>
      {state?.error && <p className="mt-3 text-[13px] text-red-300">{state.error}</p>}
      {b && (
        <div className="mt-4 space-y-4 text-[13.5px]">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2.5 py-0.5 text-[11.5px] ${HEALTH[b.health]?.cls}`}>{HEALTH[b.health]?.l ?? b.health}</span>
            {state?.at && <span className="font-mono text-[10.5px] text-white/35">{new Date(state.at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} · AI-written, check against the records</span>}
          </div>
          <p className="leading-relaxed text-white/80">{b.summary}</p>
          {b.risks.length > 0 && (
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">Risks</p>
              <ul className="mt-1.5 space-y-1.5">
                {b.risks.map((r, i) => (
                  <li key={i}>
                    <span className="text-white">{r.title}.</span> <span className="text-white/60">{r.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {b.next_steps.length > 0 && (
            <div>
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">Recommended next steps</p>
              <ol className="mt-1.5 list-decimal space-y-1 pl-5 text-white/75">
                {b.next_steps.map((s, i) => (
                  <li key={i}>
                    {s.action} <span className="text-white/40">· {s.who}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {b.missing_info.length > 0 && <p className="text-[12.5px] text-white/45">Not recorded: {b.missing_info.join("; ")}</p>}
          <div className="rounded-2xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">Draft homeowner update</p>
              <button type="button" onClick={() => navigator.clipboard.writeText(b.customer_update).then(() => setCopied(true))} className="text-[12px] text-white/55 hover:text-white">
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-1.5 whitespace-pre-wrap text-white/70">{b.customer_update}</p>
            <p className="mt-2 text-[11.5px] text-white/35">Not sent. Edit it and post it yourself under Portal → Updates if it&apos;s right.</p>
          </div>
        </div>
      )}
    </div>
  );
}
