"use client";

import { useState } from "react";
import type { JobState } from "@/app/app/jobsite/actions";
import { ActionForm } from "@/components/jobsite/kit";

export function AssessmentResponse({
  open,
  recs,
  responded,
  comment,
  action,
}: {
  open: boolean;
  recs: { id: string; title: string; kind: string; choice: string | null }[];
  responded: boolean;
  comment: string | null;
  action: (s: JobState, f: FormData) => Promise<JobState>;
}) {
  const [done, setDone] = useState(false);
  if (!open)
    return null;
  return (
    <section className="mx-auto mt-6 max-w-[860px] rounded-[18px] border border-white/15 p-6 sm:p-8 print:hidden">
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Your response</p>
      <h2 className="mt-3 text-[24px] tracking-[-0.03em]">{done ? "Thank you. We'll follow up." : responded ? "Update your choices" : "What would you like to pursue?"}</h2>
      <p className="mt-2 max-w-xl text-[14px] leading-relaxed text-white/60">
        Check what you&apos;re interested in. There&apos;s no commitment: we&apos;ll use your choices to prepare a proposal for you to review.
      </p>
      <ActionForm action={action} submit={responded ? "Update my choices" : "Send my choices"} onDone={() => setDone(true)} className="mt-6">
        <ul className="divide-y divide-white/10 rounded-2xl border border-white/10">
          {recs.map((r) => (
            <li key={r.id}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-3 text-[14.5px]">
                <input type="checkbox" name="interested" value={r.id} defaultChecked={r.choice === "interested"} className="mt-1 h-4 w-4 accent-white" />
                <span>
                  {r.title}
                  {r.kind === "optional" && <span className="ml-2 text-[12px] text-white/45">Optional</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
        <label className="block">
          <span className="mb-1.5 block text-[13px] text-white/60">Comments or questions (optional)</span>
          <textarea name="comment" rows={3} maxLength={2000} defaultValue={comment ?? ""} className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-[15px] outline-none focus:border-white/60" />
        </label>
      </ActionForm>
    </section>
  );
}
