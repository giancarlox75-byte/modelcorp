"use client";

import { useState, useTransition } from "react";
import { deleteReport, markReportReviewed, saveReport } from "@/app/app/jobsite/actions";
import type { ReportRow } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "./kit";

const fullDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const FIELDS: { k: keyof ReportRow; l: string; ph: string; rows?: number }[] = [
  { k: "work_completed", l: "Work completed", ph: "What got done today", rows: 4 },
  { k: "materials_used", l: "Materials used", ph: "e.g. 6 bags thinset, 120 sq ft tile" },
  { k: "materials_delivered", l: "Materials delivered", ph: "Deliveries received, and anything short or damaged" },
  { k: "problems", l: "Problems", ph: "Anything that went wrong or needs a decision" },
  { k: "delays", l: "Delays", ph: "What is behind schedule and why" },
  { k: "safety", l: "Safety concerns", ph: "Hazards, incidents, near misses" },
  { k: "notes", l: "Other notes", ph: "" },
];

function ReportForm({ projectId, userId, report, onDone }: { projectId: string; userId: string; report: ReportRow | null; onDone: () => void }) {
  const [submit, setSubmit] = useState(true);
  return (
    <ActionForm
      action={saveReport.bind(null, projectId, report?.id ?? null, submit)}
      submit={submit ? "Submit report" : "Save draft"}
      onDone={onDone}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <Label>Date</Label>
          <input type="date" name="report_date" defaultValue={report?.report_date ?? new Date().toISOString().slice(0, 10)} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label className="block">
          <Label>Workers on site</Label>
          <input name="workers_count" inputMode="numeric" defaultValue={report?.workers_count ?? ""} placeholder="0" className={inputCls} />
        </label>
        <label className="block">
          <Label>Weather</Label>
          <input name="weather" defaultValue={report?.weather ?? ""} placeholder="Optional" className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label hint="(names or trades)">Who was there</Label>
        <input name="workers" defaultValue={report?.workers ?? ""} className={inputCls} />
      </label>
      {FIELDS.map((f) => (
        <label key={f.k} className="block">
          <Label>{f.l}</Label>
          <textarea name={f.k} rows={f.rows ?? 2} defaultValue={(report?.[f.k] as string | null) ?? ""} placeholder={f.ph} className={inputCls} />
        </label>
      ))}
      <div>
        <Label>Photos</Label>
        <SiteUpload projectId={projectId} userId={userId} initial={report?.photo_paths ?? []} />
      </div>
      <label className="flex items-center gap-2 text-[13.5px] text-white/70">
        <input type="checkbox" checked={!submit} onChange={(e) => setSubmit(!e.target.checked)} />
        Save as a draft and finish later
      </label>
    </ActionForm>
  );
}

function ReportView({ r, urls, author }: { r: ReportRow; urls: Record<string, string>; author?: string }) {
  const flagged = [r.problems, r.delays, r.safety].some((v) => v && v.trim());
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[15.5px] font-medium">{fullDate(r.report_date)}</p>
        <div className="flex gap-1.5">
          {r.safety?.trim() && <Pill tone="warn">Safety</Pill>}
          {r.delays?.trim() && <Pill tone="warn">Delay</Pill>}
          {r.problems?.trim() && !r.delays?.trim() && <Pill tone="warn">Problem</Pill>}
          <Pill tone={r.status === "submitted" ? (r.reviewed_at ? "ok" : flagged ? "warn" : "solid") : "default"}>{r.status === "draft" ? "Draft" : r.reviewed_at ? "Reviewed" : "Submitted"}</Pill>
        </div>
      </div>
      <p className="mt-1 text-[12.5px] text-white/45">{[author, r.workers_count != null ? `${r.workers_count} on site` : null, r.workers, r.weather].filter(Boolean).join(" · ")}</p>
      <dl className="mt-3 space-y-2.5 text-[14px]">
        {FIELDS.filter((f) => (r[f.k] as string | null)?.trim()).map((f) => (
          <div key={f.k}>
            <dt className="text-[11.5px] uppercase tracking-[0.08em] text-white/40">{f.l}</dt>
            <dd className={`mt-0.5 whitespace-pre-wrap leading-relaxed ${["problems", "delays", "safety"].includes(f.k) ? "text-amber-100" : "text-white/80"}`}>{r[f.k] as string}</dd>
          </div>
        ))}
      </dl>
      <Photos paths={r.photo_paths} urls={urls} />
    </div>
  );
}

export function ReportsPanel({ mode, projectId, userId, reports, urls, authors = {} }: { mode: "staff" | "contractor"; projectId: string; userId: string; reports: ReportRow[]; urls: Record<string, string>; authors?: Record<string, string> }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [pending, start] = useTransition();
  const todayDone = reports.some((r) => r.author_id === userId && r.report_date === new Date().toISOString().slice(0, 10));

  return (
    <div>
      {mode === "contractor" && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13.5px] text-white/50">{todayDone ? "Today's report is started." : "Send a short report at the end of each day on site."}</p>
          {!todayDone && editing !== "new" && (
            <button type="button" onClick={() => setEditing("new")} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black">
              + Today&apos;s report
            </button>
          )}
        </div>
      )}
      {editing === "new" && (
        <div className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <ReportForm projectId={projectId} userId={userId} report={null} onDone={() => setEditing(null)} />
        </div>
      )}
      {reports.length === 0 && editing !== "new" ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">No daily reports yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {reports.map((r) => (
            <li key={r.id} className="rounded-2xl border border-white/10 p-4 sm:p-5">
              {editing === r.id ? (
                <ReportForm projectId={projectId} userId={userId} report={r} onDone={() => setEditing(null)} />
              ) : (
                <>
                  <ReportView r={r} urls={urls} author={mode === "staff" ? authors[r.author_id] : undefined} />
                  <div className="mt-4 flex flex-wrap gap-3 text-[13px]">
                    {mode === "contractor" && r.status === "draft" && r.author_id === userId && (
                      <>
                        <button type="button" onClick={() => setEditing(r.id)} className="h-9 rounded-full bg-white px-4 font-medium text-black">
                          Finish and submit
                        </button>
                        <button type="button" disabled={pending} onClick={() => confirm("Delete this draft?") && start(async () => void (await deleteReport(projectId, r.id)))} className="text-white/40 hover:text-red-300">
                          Delete draft
                        </button>
                      </>
                    )}
                    {mode === "staff" && r.status === "submitted" && !r.reviewed_at && (
                      <button type="button" disabled={pending} onClick={() => start(async () => void (await markReportReviewed(projectId, r.id)))} className="text-white/60 hover:text-white">
                        Mark reviewed
                      </button>
                    )}
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
