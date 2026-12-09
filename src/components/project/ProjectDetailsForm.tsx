"use client";

import { useState } from "react";
import { updateProjectDetails } from "@/app/app/projects/actions";
import { STATUS_LABEL, PROJECT_STATUSES } from "@/lib/projects/types";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { categoryLabel } from "@/lib/modernization";

type P = { id: string; status: string; manager_id: string | null; start_on: string | null; target_end_on: string | null; completed_on: string | null; budget_min: number | null; budget_max: number | null; property_address: string | null; service_categories?: string[] | null };

export function ProjectDetailsForm({
  p,
  team,
  managerName,
  progress,
  categories = [],
}: {
  p: P;
  team: { id: string; full_name: string | null }[];
  managerName: string | null;
  progress: number | null;
  categories?: { key: string; label: string }[];
}) {
  const cats = p.service_categories ?? [];
  const [edit, setEdit] = useState(false);
  const day = (d: string | null) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");
  const today = new Date().toISOString().slice(0, 10);
  const late = p.target_end_on && p.target_end_on < today && !["completed", "cancelled"].includes(p.status);
  if (!edit)
    return (
      <div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
          <div>
            <dt className="text-white/40">Status</dt>
            <dd>{STATUS_LABEL[p.status] ?? p.status}</dd>
          </div>
          <div>
            <dt className="text-white/40">Project manager</dt>
            <dd>{managerName ?? "Not assigned"}</dd>
          </div>
          <div>
            <dt className="text-white/40">Start</dt>
            <dd>{day(p.start_on)}</dd>
          </div>
          <div>
            <dt className="text-white/40">{p.completed_on ? "Completed" : "Target completion"}</dt>
            <dd className={late ? "text-amber-200" : ""}>{p.completed_on ? day(p.completed_on) : day(p.target_end_on)}{late ? " · late" : ""}</dd>
          </div>
          <div className="col-span-2">
            <dt className="text-white/40">Services</dt>
            <dd>{cats.length ? cats.map((c) => categoryLabel(c, categories)).join(", ") : "—"}</dd>
          </div>
        </dl>
        {progress != null && (
          <div className="mt-4">
            <div className="flex justify-between text-[12px] text-white/45">
              <span>Progress (milestones)</span>
              <span>{progress}%</span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
        <button type="button" onClick={() => setEdit(true)} className="mt-4 text-[13px] text-white/60 hover:text-white">
          Edit details →
        </button>
      </div>
    );
  return (
    <ActionForm action={updateProjectDetails.bind(null, p.id)} submit="Save details" onDone={() => setEdit(false)}>
      <label className="block">
        <Label>Status</Label>
        <select name="status" defaultValue={p.status} className={inputCls}>
          {PROJECT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <Label>Project manager</Label>
        <select name="manager_id" defaultValue={p.manager_id ?? ""} className={inputCls}>
          <option value="">Not assigned</option>
          {team.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name ?? "Team member"}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <Label>Start</Label>
          <input type="date" name="start_on" defaultValue={p.start_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label className="block">
          <Label>Target completion</Label>
          <input type="date" name="target_end_on" defaultValue={p.target_end_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        <label className="block">
          <Label>Completed on</Label>
          <input type="date" name="completed_on" defaultValue={p.completed_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <Label>Budget from ($)</Label>
          <input name="budget_min" inputMode="numeric" defaultValue={p.budget_min ?? ""} className={inputCls} />
        </label>
        <label className="block">
          <Label>Budget to ($)</Label>
          <input name="budget_max" inputMode="numeric" defaultValue={p.budget_max ?? ""} className={inputCls} />
        </label>
      </div>
      {categories.length > 0 && (
        <fieldset>
          <input type="hidden" name="categories_shown" value="1" />
          <Label>Services</Label>
          <div className="flex flex-wrap gap-1.5">
            {categories.map((c) => (
              <label key={c.key} className="cursor-pointer">
                <input type="checkbox" name="service_categories" value={c.key} defaultChecked={cats.includes(c.key)} className="peer sr-only" />
                <span className="inline-flex h-8 items-center rounded-full border border-white/15 px-3 text-[12.5px] text-white/70 peer-checked:border-white peer-checked:bg-white peer-checked:text-black">{c.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <label className="block">
        <Label>Property address</Label>
        <input name="property_address" maxLength={300} defaultValue={p.property_address ?? ""} className={inputCls} />
      </label>
      <button type="button" onClick={() => setEdit(false)} className="text-[13px] text-white/50 hover:text-white">
        Cancel
      </button>
    </ActionForm>
  );
}
