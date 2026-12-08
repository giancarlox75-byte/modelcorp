"use client";

import { useState, useTransition } from "react";
import { deleteTask, reviewTask, saveTask, updateMyTask } from "@/app/app/jobsite/actions";
import { TASK_PRIORITY, TASK_STATUS, shortDate, type TaskRow } from "@/lib/jobsite/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "./kit";

type Mode = "staff" | "contractor";
const today = () => new Date().toISOString().slice(0, 10);
const overdue = (t: TaskRow) => !!t.due_on && t.due_on < today() && !["completed", "approved"].includes(t.status);

function TaskForm({ projectId, task, contractors, onDone }: { projectId: string; task: TaskRow | null; contractors: { id: string; name: string }[]; onDone: () => void }) {
  return (
    <ActionForm action={saveTask.bind(null, projectId, task?.id ?? null)} submit={task ? "Save task" : "Add task"} onDone={onDone}>
      <label className="block">
        <Label>Task</Label>
        <input name="title" defaultValue={task?.title} required maxLength={200} placeholder="e.g. Install shower pan and waterproof" className={inputCls} />
      </label>
      <label className="block">
        <Label hint="(instructions, materials, access)">Details</Label>
        <textarea name="description" defaultValue={task?.description ?? ""} rows={3} maxLength={4000} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="block sm:col-span-2">
          <Label>Assigned to</Label>
          <select name="contractor_id" defaultValue={task?.contractor_id ?? ""} className={inputCls}>
            <option value="">Model Corp. (internal)</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <Label>Start</Label>
          <input type="date" name="start_on" defaultValue={task?.start_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label className="block">
          <Label>Due</Label>
          <input type="date" name="due_on" defaultValue={task?.due_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
      </div>
      <label className="block sm:w-48">
        <Label>Priority</Label>
        <select name="priority" defaultValue={task?.priority ?? "normal"} className={inputCls}>
          {Object.entries(TASK_PRIORITY).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </label>
    </ActionForm>
  );
}

function TaskCard({ t, mode, projectId, userId, urls, contractorName, contractors }: { t: TaskRow; mode: Mode; projectId: string; userId: string; urls: Record<string, string>; contractorName?: string; contractors: { id: string; name: string }[] }) {
  const [open, setOpen] = useState<null | "edit" | "update" | "review">(null);
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const s = TASK_STATUS[t.status] ?? { l: t.status, tone: "default" as const };
  const closed = t.status === "approved";
  const quick = (status: string) =>
    start(async () => {
      const r = await updateMyTask(projectId, t.id, status, undefined, new FormData());
      setErr(r?.error ?? null);
    });

  return (
    <li className={`rounded-2xl border p-4 sm:p-5 ${overdue(t) ? "border-amber-300/40" : "border-white/10"}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[15.5px] font-medium leading-snug">{t.title}</p>
          <p className="mt-1 text-[12.5px] text-white/45">
            {[mode === "staff" ? (contractorName ?? "Internal") : null, t.due_on ? `Due ${shortDate(t.due_on)}` : null, t.priority !== "normal" ? TASK_PRIORITY[t.priority] : null].filter(Boolean).join(" · ")}
            {overdue(t) && <span className="ml-1.5 text-amber-200">· overdue</span>}
          </p>
        </div>
        <Pill tone={s.tone}>{s.l}</Pill>
      </div>
      {t.description && <p className="mt-3 whitespace-pre-wrap text-[14px] leading-relaxed text-white/70">{t.description}</p>}
      {t.status === "blocked" && t.blocked_reason && <p className="mt-3 rounded-xl bg-amber-300/[0.07] px-3 py-2 text-[13px] text-amber-100">Blocked: {t.blocked_reason}</p>}
      {t.completion_notes && <p className="mt-3 text-[13px] text-white/60">Completion notes: {t.completion_notes}</p>}
      {t.review_note && <p className="mt-2 text-[13px] text-white/60">Model Corp.: {t.review_note}</p>}
      <Photos paths={t.photo_paths} urls={urls} />
      {err && <p className="mt-2 text-[12.5px] text-red-300">{err}</p>}

      {mode === "contractor" && !closed && (
        <div className="mt-4 flex flex-wrap gap-2">
          {!t.acknowledged_at && (
            <button type="button" disabled={pending} onClick={() => quick("acknowledge")} className="h-10 rounded-full bg-white px-4 text-[13.5px] font-medium text-black">
              Got it
            </button>
          )}
          {t.status !== "in_progress" && t.status !== "completed" && (
            <button type="button" disabled={pending} onClick={() => quick("in_progress")} className="h-10 rounded-full border border-white/20 px-4 text-[13.5px]">
              Start work
            </button>
          )}
          <button type="button" onClick={() => setOpen(open === "update" ? null : "update")} className="h-10 rounded-full border border-white/20 px-4 text-[13.5px]">
            {open === "update" ? "Close" : "Report progress"}
          </button>
        </div>
      )}
      {mode === "contractor" && open === "update" && (
        <ContractorUpdate projectId={projectId} task={t} userId={userId} onDone={() => setOpen(null)} />
      )}

      {mode === "staff" && (
        <div className="mt-4 flex flex-wrap gap-3 text-[13px]">
          {["completed", "awaiting_inspection"].includes(t.status) && (
            <button type="button" onClick={() => setOpen(open === "review" ? null : "review")} className="h-9 rounded-full bg-white px-4 font-medium text-black">
              Review
            </button>
          )}
          <button type="button" onClick={() => setOpen(open === "edit" ? null : "edit")} className="text-white/60 hover:text-white">
            {open === "edit" ? "Close" : "Edit"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => confirm(`Delete "${t.title}"?`) && start(async () => setErr((await deleteTask(projectId, t.id))?.error ?? null))}
            className="text-white/40 hover:text-red-300"
          >
            Delete
          </button>
        </div>
      )}
      {mode === "staff" && open === "edit" && (
        <div className="mt-4 border-t border-white/10 pt-4">
          <TaskForm projectId={projectId} task={t} contractors={contractors} onDone={() => setOpen(null)} />
        </div>
      )}
      {mode === "staff" && open === "review" && (
        <div className="mt-4 grid gap-3 border-t border-white/10 pt-4 sm:grid-cols-2">
          <ActionForm action={reviewTask.bind(null, projectId, t.id, true)} submit="Approve" onDone={() => setOpen(null)}>
            <input name="note" placeholder="Note (optional)" className={inputCls} />
          </ActionForm>
          <ActionForm action={reviewTask.bind(null, projectId, t.id, false)} submit="Send back" submitVariant="outline" onDone={() => setOpen(null)}>
            <input name="note" placeholder="What still needs doing" className={inputCls} />
          </ActionForm>
        </div>
      )}
    </li>
  );
}

function ContractorUpdate({ projectId, task, userId, onDone }: { projectId: string; task: TaskRow; userId: string; onDone: () => void }) {
  const [status, setStatus] = useState<"completed" | "blocked" | "awaiting_inspection">("completed");
  return (
    <div className="mt-4 border-t border-white/10 pt-4">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(
          [
            ["completed", "Work is done"],
            ["awaiting_inspection", "Ready for inspection"],
            ["blocked", "I'm blocked / delayed"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setStatus(k)} className={`rounded-full px-3.5 py-2 text-[13px] ${status === k ? "bg-white text-black" : "border border-white/15 text-white/70"}`}>
            {l}
          </button>
        ))}
      </div>
      <ActionForm key={status} action={updateMyTask.bind(null, projectId, task.id, status)} submit="Send update" onDone={onDone}>
        <textarea
          name="note"
          rows={3}
          required={status === "blocked"}
          placeholder={status === "blocked" ? "What's blocking the work, and what do you need?" : "Notes for Model Corp. (optional)"}
          className={inputCls}
        />
        <SiteUpload projectId={projectId} userId={userId} label="Photos" />
        {status === "completed" && <p className="text-[12px] text-white/40">Model Corp. reviews completed work before it is approved.</p>}
      </ActionForm>
    </div>
  );
}

export function TasksPanel({ mode, projectId, userId, tasks, urls, contractors = [] }: { mode: Mode; projectId: string; userId: string; tasks: TaskRow[]; urls: Record<string, string>; contractors?: { id: string; name: string }[] }) {
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState<"open" | "review" | "all">("open");
  const names = new Map(contractors.map((c) => [c.id, c.name]));
  const list = tasks.filter((t) => (filter === "all" ? true : filter === "review" ? ["completed", "awaiting_inspection"].includes(t.status) : t.status !== "approved"));
  const reviewCount = tasks.filter((t) => ["completed", "awaiting_inspection"].includes(t.status)).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 text-[13px]">
          {(
            [
              ["open", "Open"],
              ["review", `Needs review${reviewCount ? ` (${reviewCount})` : ""}`],
              ["all", "All"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} type="button" onClick={() => setFilter(k)} className={`rounded-full px-3.5 py-1.5 ${filter === k ? "bg-white/[0.12] text-white" : "text-white/50 hover:text-white"}`}>
              {l}
            </button>
          ))}
        </div>
        {mode === "staff" && (
          <button type="button" onClick={() => setAdding((a) => !a)} className="h-10 rounded-full bg-white px-4 text-[13.5px] font-medium text-black">
            {adding ? "Close" : "+ New task"}
          </button>
        )}
      </div>
      {adding && (
        <div className="mt-4 rounded-2xl border border-white/10 p-5">
          <TaskForm projectId={projectId} task={null} contractors={contractors} onDone={() => setAdding(false)} />
        </div>
      )}
      {list.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">
          {tasks.length === 0 ? (mode === "staff" ? "No tasks yet. Break the scope into tasks and assign them." : "No tasks assigned to you yet.") : "Nothing here."}
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {list.map((t) => (
            <TaskCard key={t.id} t={t} mode={mode} projectId={projectId} userId={userId} urls={urls} contractorName={t.contractor_id ? names.get(t.contractor_id) : undefined} contractors={contractors} />
          ))}
        </ul>
      )}
    </div>
  );
}
