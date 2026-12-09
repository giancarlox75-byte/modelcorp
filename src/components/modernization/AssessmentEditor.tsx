"use client";

import { useActionState, useState, useTransition } from "react";
import type { JobState } from "@/app/app/jobsite/actions";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { Button, Notice } from "@/components/ui/form";
import { ASSESSMENT_AREAS, ASSESSMENT_STATUS, AREA_LABEL, PRIORITY_LABEL, RATING_LABEL, categoryLabel, costRange, type AssessmentRec } from "@/lib/modernization";

export interface Assessment {
  id: string;
  title: string;
  status: string;
  property_address: string | null;
  home_age_years: number | null;
  square_feet: number | null;
  stories: number | null;
  goals: string | null;
  priorities: string | null;
  budget_note: string | null;
  findings: Record<string, { rating: number | null; notes: string | null }>;
  summary: string | null;
  report_token: string | null;
  sent_at: string | null;
  responded_at: string | null;
  customer_comment: string | null;
  proposal_id: string | null;
  project_id: string | null;
}

type Act = (s: JobState, f: FormData) => Promise<JobState>;

export function AssessmentEditor({
  a,
  recs,
  categories,
  siteUrl,
  actions,
}: {
  a: Assessment;
  recs: AssessmentRec[];
  categories: { key: string; label: string }[];
  siteUrl: string;
  actions: { saveDetails: Act; saveRec: Act; deleteRec: (recId: string) => Promise<JobState>; send: (s: JobState) => Promise<JobState>; archive: (archived: boolean) => Promise<JobState>; convert: (s: JobState) => Promise<JobState> };
}) {
  const [addRec, setAddRec] = useState(false);
  const [sendState, send, sending] = useActionState(actions.send, undefined);
  const [convState, convert, converting] = useActionState(actions.convert, undefined);
  const [pending, start] = useTransition();
  const [copied, setCopied] = useState(false);
  const token = sendState?.id ?? a.report_token;
  const link = token ? `${siteUrl}/a/${token}` : null;
  const st = ASSESSMENT_STATUS[a.status] ?? { l: a.status };
  const interested = recs.filter((r) => r.customer_choice === "interested").length;
  const responded = recs.some((r) => r.customer_choice);
  const total = (list: AssessmentRec[]) => list.reduce((acc, r) => ({ lo: acc.lo + (r.cost_low_cents ?? 0), hi: acc.hi + (r.cost_high_cents ?? r.cost_low_cents ?? 0) }), { lo: 0, hi: 0 });
  const rec = total(recs.filter((r) => r.kind === "recommended"));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-12">
      <div className="space-y-10 lg:col-span-8">
        <section>
          <h2 className="border-b border-line pb-3 text-[20px] tracking-[-0.02em]">Home and findings</h2>
          <div className="mt-5">
            <ActionForm action={actions.saveDetails} submit="Save findings" successText="Saved.">
              <div className="grid gap-3 sm:grid-cols-4">
                <label className="sm:col-span-4">
                  <Label>Report title</Label>
                  <input name="title" maxLength={160} defaultValue={a.title} className={inputCls} />
                </label>
                <label className="sm:col-span-4">
                  <Label>Property address</Label>
                  <input name="property_address" maxLength={300} defaultValue={a.property_address ?? ""} className={inputCls} />
                </label>
                <label>
                  <Label>Home age (years)</Label>
                  <input name="home_age_years" inputMode="numeric" defaultValue={a.home_age_years ?? ""} className={inputCls} />
                </label>
                <label>
                  <Label>Square feet</Label>
                  <input name="square_feet" inputMode="numeric" defaultValue={a.square_feet ?? ""} className={inputCls} />
                </label>
                <label>
                  <Label>Stories</Label>
                  <input name="stories" inputMode="numeric" defaultValue={a.stories ?? ""} className={inputCls} />
                </label>
                <label>
                  <Label>Budget</Label>
                  <input name="budget_note" maxLength={300} defaultValue={a.budget_note ?? ""} placeholder="As discussed" className={inputCls} />
                </label>
                <label className="sm:col-span-2">
                  <Label>Homeowner&apos;s goals</Label>
                  <textarea name="goals" rows={3} maxLength={4000} defaultValue={a.goals ?? ""} className={inputCls} />
                </label>
                <label className="sm:col-span-2">
                  <Label>Their priorities</Label>
                  <textarea name="priorities" rows={3} maxLength={2000} defaultValue={a.priorities ?? ""} className={inputCls} />
                </label>
              </div>
              <div className="divide-y divide-line rounded-2xl border border-line">
                {ASSESSMENT_AREAS.map((ar) => {
                  const f = a.findings?.[ar.k];
                  return (
                    <div key={ar.k} className="grid gap-3 p-4 sm:grid-cols-[200px_160px_1fr]">
                      <p className="pt-2 text-[14.5px]">{ar.l}</p>
                      <select name={`rating_${ar.k}`} defaultValue={f?.rating ?? ""} aria-label={`${ar.l} rating`} className={inputCls}>
                        <option value="">Not rated</option>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {RATING_LABEL[n]}
                          </option>
                        ))}
                      </select>
                      <textarea name={`notes_${ar.k}`} rows={2} maxLength={1500} defaultValue={f?.notes ?? ""} aria-label={`${ar.l} notes`} placeholder="What you observed" className={inputCls} />
                    </div>
                  );
                })}
              </div>
              <label className="block">
                <Label>Summary for the homeowner</Label>
                <textarea name="summary" rows={4} maxLength={4000} defaultValue={a.summary ?? ""} className={inputCls} placeholder="The big picture: what's in good shape, what needs attention, and what we'd do first." />
              </label>
            </ActionForm>
          </div>
        </section>

        <section>
          <div className="flex items-end justify-between gap-4 border-b border-line pb-3">
            <h2 className="text-[20px] tracking-[-0.02em]">Recommendations · {recs.length}</h2>
            <button onClick={() => setAddRec((v) => !v)} className="text-[13px] text-white/60 hover:text-white">
              {addRec ? "Cancel" : "+ Add recommendation"}
            </button>
          </div>
          {addRec && (
            <div className="mt-4 rounded-2xl border border-line p-5">
              <RecForm action={actions.saveRec} categories={categories} onDone={() => setAddRec(false)} />
            </div>
          )}
          {recs.length === 0 && !addRec && <p className="mt-6 text-[14px] text-white/50">No recommendations yet.</p>}
          <ul className="mt-2 divide-y divide-line">
            {recs.map((r) => (
              <li key={r.id} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[15.5px]">
                      {r.title}
                      {r.kind === "optional" && <span className="ml-2 text-[12px] text-white/45">Optional</span>}
                    </p>
                    <p className="mt-0.5 text-[12.5px] text-white/50">
                      {[AREA_LABEL[r.area], PRIORITY_LABEL[r.priority], costRange(r.cost_low_cents, r.cost_high_cents), r.specialist && `Specialist: ${r.specialist}`].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {r.customer_choice && (
                    <span className={`rounded-full border px-3 py-1 text-[12px] ${r.customer_choice === "interested" ? "border-white bg-white text-black" : "border-white/20 text-white/55"}`}>
                      {r.customer_choice === "interested" ? "Interested" : "Not now"}
                    </span>
                  )}
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-[13px] text-white/50 hover:text-white">Edit</summary>
                  <div className="mt-4">
                    <RecForm r={r} action={actions.saveRec} categories={categories} />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => confirm("Delete this recommendation?") && start(async () => void (await actions.deleteRec(r.id)))}
                      className="mt-3 text-[12.5px] text-red-300/80 hover:text-red-200"
                    >
                      Delete recommendation
                    </button>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-8 lg:col-span-4">
        <div className="rounded-[20px] border border-line p-6">
          <p className="eyebrow">Status</p>
          <p className="mt-2 text-[20px] tracking-[-0.02em]">{st.l}</p>
          {recs.length > 0 && (
            <p className="mt-2 text-[13px] text-white/55">
              Recommended work: {costRange(rec.lo || null, rec.hi || null)}
              {responded && ` · ${interested} marked interested`}
            </p>
          )}
          {a.customer_comment && <p className="mt-3 rounded-xl border border-line px-3 py-2 text-[13.5px] text-white/75">“{a.customer_comment}”</p>}
          <form action={send} className="mt-5">
            <Button className="h-11 w-full" disabled={sending}>
              {a.report_token ? "Update and keep link" : "Send report to customer"}
            </Button>
          </form>
          {sendState?.error && <div className="mt-3"><Notice tone="error">{sendState.error}</Notice></div>}
          {link && (
            <div className="mt-4 space-y-2">
              <p className="break-all rounded-xl border border-line px-3 py-2 font-mono text-[11.5px] text-white/60">{link}</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}
                  className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] hover:border-white"
                >
                  {copied ? "Copied" : "Copy link"}
                </button>
                <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-full border border-line-strong px-4 text-[12.5px] hover:border-white">
                  Open report
                </a>
              </div>
              <p className="text-[12px] text-white/40">Share the link by email or text. Anyone with it can view the report, so send it only to the homeowner.</p>
            </div>
          )}
        </div>
        <div className="rounded-[20px] border border-line p-6">
          <p className="eyebrow">Proposal</p>
          <p className="mt-2 text-[13.5px] leading-relaxed text-white/60">
            {responded
              ? "Creates a draft proposal from the recommendations the customer marked interested."
              : "Creates a draft proposal from the recommended items (optional ones come in as optional upgrades). Usually you'd wait for the customer's response."}{" "}
            Lines are priced at the top of each range for you to refine. A project is created from the lead if there isn&apos;t one.
          </p>
          <form action={convert} className="mt-4">
            <Button variant="outline" className="h-11 w-full" disabled={converting || recs.length === 0}>
              {a.proposal_id ? "Create a new draft proposal" : "Convert to proposal"}
            </Button>
          </form>
          {convState?.error && <div className="mt-3"><Notice tone="error">{convState.error}</Notice></div>}
          {a.project_id && a.proposal_id && (
            <a href={`/app/projects/${a.project_id}/proposal`} className="mt-3 block text-[13px] text-white/60 hover:text-white">
              Open the proposal →
            </a>
          )}
        </div>
        <button
          type="button"
          disabled={pending}
          onClick={() => start(async () => void (await actions.archive(a.status !== "archived")))}
          className="text-[12.5px] text-white/45 hover:text-white"
        >
          {a.status === "archived" ? "Restore assessment" : "Archive assessment"}
        </button>
      </aside>
    </div>
  );
}

function RecForm({ r, action, categories, onDone }: { r?: AssessmentRec; action: Act; categories: { key: string; label: string }[]; onDone?: () => void }) {
  const dollars = (c: number | null | undefined) => (c == null ? "" : String(c / 100));
  return (
    <ActionForm action={action} submit={r ? "Save" : "Add recommendation"} successText={r ? "Saved." : undefined} onDone={onDone}>
      {r && <input type="hidden" name="id" value={r.id} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="sm:col-span-3">
          <Label>Recommendation</Label>
          <input name="title" required maxLength={200} defaultValue={r?.title} placeholder="e.g. Add water leak sensors and an automatic shutoff valve" className={inputCls} />
        </label>
        <label>
          <Label>Area</Label>
          <select name="area" defaultValue={r?.area ?? "remodeling"} className={inputCls}>
            {ASSESSMENT_AREAS.map((a) => (
              <option key={a.k} value={a.k}>
                {a.l}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Label>Type</Label>
          <select name="kind" defaultValue={r?.kind ?? "recommended"} className={inputCls}>
            <option value="recommended">Recommended</option>
            <option value="optional">Optional upgrade</option>
          </select>
        </label>
        <label>
          <Label>Priority</Label>
          <select name="priority" defaultValue={r?.priority ?? 2} className={inputCls}>
            {[1, 2, 3].map((n) => (
              <option key={n} value={n}>
                {PRIORITY_LABEL[n]}
              </option>
            ))}
          </select>
        </label>
        <label>
          <Label hint="$">Cost range, low</Label>
          <input name="cost_low" inputMode="decimal" defaultValue={dollars(r?.cost_low_cents)} className={inputCls} />
        </label>
        <label>
          <Label hint="$">Cost range, high</Label>
          <input name="cost_high" inputMode="decimal" defaultValue={dollars(r?.cost_high_cents)} className={inputCls} />
        </label>
        <label>
          <Label>Service</Label>
          <select name="service_category" defaultValue={r?.service_category ?? ""} className={inputCls}>
            <option value="">From the area</option>
            {categories.map((c) => (
              <option key={c.key} value={c.key}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="sm:col-span-3">
          <Label>Why, and what&apos;s involved</Label>
          <textarea name="detail" rows={2} maxLength={2000} defaultValue={r?.detail ?? ""} className={inputCls} />
        </label>
        <label className="sm:col-span-3">
          <Label hint="if any">Specialist required</Label>
          <input name="specialist" maxLength={200} defaultValue={r?.specialist ?? ""} placeholder="e.g. Licensed electrician" className={inputCls} />
        </label>
        <label className="sm:col-span-3">
          <Label hint="only where it can be reasonably supported">Energy note</Label>
          <input name="energy_note" maxLength={600} defaultValue={r?.energy_note ?? ""} className={inputCls} />
        </label>
        <label className="sm:col-span-2">
          <Label hint="verified programs only">Rebate or incentive</Label>
          <input name="rebate_note" maxLength={600} defaultValue={r?.rebate_note ?? ""} className={inputCls} />
        </label>
        <label>
          <Label hint="required with a rebate">Program link (https://)</Label>
          <input name="rebate_source_url" maxLength={1000} defaultValue={r?.rebate_source_url ?? ""} className={inputCls} />
        </label>
      </div>
      {r?.service_category && <p className="text-[12px] text-white/40">Service: {categoryLabel(r.service_category, categories)}</p>}
    </ActionForm>
  );
}
