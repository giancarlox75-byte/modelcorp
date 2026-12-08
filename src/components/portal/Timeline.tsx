"use client";

import { useState, useTransition } from "react";
import { addStandardMilestones, deleteMilestone, deleteUpdate, saveMilestone, saveUpdate, setMilestoneStatus, setUpdateVisibility } from "@/app/app/portal/actions";
import { MILESTONE_STATUS, STANDARD_MILESTONES, dateTime, longDate, type MilestoneRow, type UpdateRow } from "@/lib/portal/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "@/components/jobsite/kit";
import type { JobState } from "@/app/app/jobsite/actions";

/** A small button that runs a server action and shows any error next to it. */
export function RunButton({ run, children, confirm: ask, className = "" }: { run: () => Promise<JobState>; children: React.ReactNode; confirm?: string; className?: string }) {
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (ask && !window.confirm(ask)) return;
          setErr(null);
          start(async () => {
            const r = await run();
            if (r?.error) setErr(r.error);
          });
        }}
        className={className || "text-[12.5px] text-white/50 underline-offset-4 hover:text-white hover:underline disabled:opacity-40"}
      >
        {children}
      </button>
      {err && <span className="text-[12px] text-red-300">{err}</span>}
    </span>
  );
}

const DOT: Record<string, string> = { done: "bg-white border-white", in_progress: "bg-white/40 border-white", delayed: "bg-amber-300 border-amber-300", upcoming: "bg-black border-white/30" };

export function Timeline({ projectId, staff, milestones }: { projectId: string; staff: boolean; milestones: MilestoneRow[] }) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const done = milestones.filter((m) => m.status === "done").length;

  const form = (m: MilestoneRow | null) => (
    <ActionForm action={saveMilestone.bind(null, projectId, m?.id ?? null)} submit={m ? "Save milestone" : "Add milestone"} onDone={() => setEditing(null)} className="mt-3 rounded-2xl border border-white/10 p-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <Label>Milestone</Label>
          <input name="title" required maxLength={160} defaultValue={m?.title} className={inputCls} />
        </label>
        <label className="block">
          <Label>Planned date</Label>
          <input type="date" name="planned_on" defaultValue={m?.planned_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
      </div>
      <label className="block">
        <Label hint="optional">Details</Label>
        <textarea name="description" rows={2} maxLength={2000} defaultValue={m?.description ?? ""} className={inputCls} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <select name="status" defaultValue={m?.status ?? "upcoming"} className={`${inputCls} w-auto`}>
          {Object.entries(MILESTONE_STATUS).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-[13.5px] text-white/70">
          <input type="checkbox" name="visible_to_customer" defaultChecked={m?.visible_to_customer ?? true} className="h-4 w-4 accent-white" />
          Homeowner can see it
        </label>
      </div>
      <input type="hidden" name="sort" value={(milestones.at(-1)?.sort ?? 0) + 10} />
    </ActionForm>
  );

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13.5px] text-white/50">{milestones.length ? `${done} of ${milestones.length} milestones done.` : staff ? "No milestones yet." : "Your project manager will add the schedule here."}</p>
        {staff && (
          <div className="flex flex-wrap gap-2">
            {milestones.length === 0 && (
              <RunButton run={() => addStandardMilestones(projectId, STANDARD_MILESTONES)} className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
                Add standard milestones
              </RunButton>
            )}
            <button type="button" onClick={() => setEditing(editing === "new" ? null : "new")} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
              {editing === "new" ? "Close" : "+ Milestone"}
            </button>
          </div>
        )}
      </div>
      {editing === "new" && form(null)}
      {milestones.length > 0 && (
        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-white" style={{ width: `${Math.round((done / milestones.length) * 100)}%` }} />
        </div>
      )}
      <ol className="relative mt-6 space-y-1 border-l border-white/10 pl-6">
        {milestones.map((m) => (
          <li key={m.id} className="relative pb-5">
            <span className={`absolute -left-[31px] top-1.5 h-3 w-3 rounded-full border-2 ${DOT[m.status] ?? DOT.upcoming}`} />
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className={`text-[15px] font-medium ${m.status === "done" ? "text-white/60" : ""}`}>{m.title}</p>
                <p className="mt-0.5 text-[12.5px] text-white/45">
                  {m.status === "done" ? `Done ${longDate(m.done_on)}` : m.planned_on ? `Planned ${longDate(m.planned_on)}` : "Date to be set"}
                  {staff && !m.visible_to_customer && <span className="ml-2 text-amber-200/80">· hidden from homeowner</span>}
                </p>
                {m.description && <p className="mt-1.5 max-w-xl whitespace-pre-wrap text-[13.5px] text-white/65">{m.description}</p>}
              </div>
              <Pill tone={m.status === "done" ? "ok" : m.status === "delayed" ? "warn" : m.status === "in_progress" ? "solid" : "default"}>{MILESTONE_STATUS[m.status]}</Pill>
            </div>
            {staff && (
              <div className="mt-2 flex flex-wrap gap-4">
                {m.status !== "done" && <RunButton run={() => setMilestoneStatus(projectId, m.id, "done")}>Mark done</RunButton>}
                {m.status === "upcoming" && <RunButton run={() => setMilestoneStatus(projectId, m.id, "in_progress")}>Start</RunButton>}
                <button type="button" onClick={() => setEditing(editing === m.id ? null : m.id)} className="text-[12.5px] text-white/50 hover:text-white">
                  {editing === m.id ? "Close" : "Edit"}
                </button>
                <RunButton run={() => deleteMilestone(projectId, m.id)} confirm="Delete this milestone?">
                  Delete
                </RunButton>
              </div>
            )}
            {editing === m.id && form(m)}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Updates({ projectId, userId, staff, updates, urls, authors }: { projectId: string; userId: string; staff: boolean; updates: UpdateRow[]; urls: Record<string, string>; authors: Record<string, string> }) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {staff && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[13.5px] text-white/50">Post progress with photos. Updates marked visible notify the homeowner.</p>
          <button type="button" onClick={() => setAdding((a) => !a)} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
            {adding ? "Close" : "+ Update"}
          </button>
        </div>
      )}
      {adding && (
        <ActionForm action={saveUpdate.bind(null, projectId)} submit="Post update" onDone={() => setAdding(false)} className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <label className="block">
            <Label>Title</Label>
            <input name="title" required maxLength={160} placeholder="e.g. Tile is in" className={inputCls} />
          </label>
          <label className="block">
            <Label>What happened</Label>
            <textarea name="body" rows={4} maxLength={5000} className={inputCls} />
          </label>
          <div>
            <Label>Photos</Label>
            <SiteUpload projectId={projectId} userId={userId} />
          </div>
          <label className="flex items-center gap-2 text-[13.5px] text-white/70">
            <input type="checkbox" name="visible_to_customer" defaultChecked className="h-4 w-4 accent-white" />
            Share with the homeowner
          </label>
        </ActionForm>
      )}
      {updates.length === 0 && !adding ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">{staff ? "No updates yet." : "Progress updates and photos from your project team will appear here."}</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {updates.map((u) => (
            <li key={u.id} className="rounded-2xl border border-white/10 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-[15.5px] font-medium">{u.title}</p>
                  <p className="mt-0.5 text-[12.5px] text-white/45">{[u.author_id ? authors[u.author_id] : null, dateTime(u.created_at)].filter(Boolean).join(" · ")}</p>
                </div>
                {staff && <Pill tone={u.visible_to_customer ? "default" : "warn"}>{u.visible_to_customer ? "Shared" : "Internal"}</Pill>}
              </div>
              {u.body && <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-white/75">{u.body}</p>}
              <Photos paths={u.photo_paths} urls={urls} />
              {staff && (
                <div className="mt-3 flex gap-4">
                  <RunButton run={() => setUpdateVisibility(projectId, u.id, !u.visible_to_customer)}>{u.visible_to_customer ? "Hide from homeowner" : "Share with homeowner"}</RunButton>
                  <RunButton run={() => deleteUpdate(projectId, u.id)} confirm="Delete this update?">
                    Delete
                  </RunButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
