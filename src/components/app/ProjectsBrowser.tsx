"use client";

import { useMemo, useState } from "react";
import type { ProjectSummary } from "@/lib/dashboard/types";
import { ProjectListRow } from "./ProjectBits";

const FILTERS = [
  { k: "active", l: "Active", test: (s: string) => !["completed", "cancelled"].includes(s) },
  { k: "design", l: "In design", test: (s: string) => ["draft", "designing", "design_approved"].includes(s) },
  { k: "build", l: "Quoting & building", test: (s: string) => ["estimate_requested", "quoted", "contracted", "in_progress"].includes(s) },
  { k: "done", l: "Completed", test: (s: string) => s === "completed" },
  { k: "all", l: "All", test: () => true },
] as const;

const SORTS = {
  updated: { l: "Last updated", fn: (a: ProjectSummary, b: ProjectSummary) => b.updated_at.localeCompare(a.updated_at) },
  created: { l: "Newest", fn: (a: ProjectSummary, b: ProjectSummary) => b.created_at.localeCompare(a.created_at) },
  name: { l: "Name", fn: (a: ProjectSummary, b: ProjectSummary) => a.name.localeCompare(b.name) },
};

export function ProjectsBrowser({ projects, now }: { projects: ProjectSummary[]; now: number }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["k"]>("active");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<keyof typeof SORTS>("updated");

  const counts = useMemo(() => Object.fromEntries(FILTERS.map((f) => [f.k, projects.filter((p) => f.test(p.status)).length])), [projects]);
  const shown = useMemo(() => {
    const f = FILTERS.find((x) => x.k === filter)!;
    const term = q.trim().toLowerCase();
    return projects
      .filter((p) => f.test(p.status))
      .filter((p) => !term || p.name.toLowerCase().includes(term) || (p.property_address ?? "").toLowerCase().includes(term))
      .sort(SORTS[sort].fn);
  }, [projects, filter, q, sort]);

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="-mx-1 flex gap-1 overflow-x-auto px-1">
          {FILTERS.map((f) => (
            <button
              key={f.k}
              onClick={() => setFilter(f.k)}
              className={`shrink-0 rounded-full border px-4 py-2 text-[13px] transition-colors ${filter === f.k ? "border-white bg-white text-black" : "border-line-strong text-white/65 hover:border-white/60"}`}
            >
              {f.l}
              <span className={`ml-2 font-mono text-[10.5px] ${filter === f.k ? "text-black/50" : "text-white/35"}`}>{counts[f.k]}</span>
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search projects"
            aria-label="Search projects"
            className="h-10 w-full rounded-full border border-line-strong bg-transparent px-4 text-[13.5px] outline-none placeholder:text-white/30 focus:border-white lg:w-64"
          />
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as keyof typeof SORTS)}
            aria-label="Sort"
            className="h-10 rounded-full border border-line-strong bg-ink px-4 text-[13px] text-white/75 outline-none focus:border-white"
          >
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-[22px] border border-line bg-ink-2">
        <div className="hidden grid-cols-[84px_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] gap-6 border-b border-line px-5 py-3 font-mono text-[10px] uppercase tracking-[0.12em] text-white/35 md:grid">
          <span />
          <span>Project</span>
          <span>Stage</span>
          <span>Updated</span>
          <span className="w-10 text-right">Ready</span>
        </div>
        {shown.length === 0 ? (
          <p className="px-6 py-14 text-center text-[14px] text-white/40">{q ? `No projects match “${q}”.` : "No projects in this view."}</p>
        ) : (
          <div className="divide-y divide-line">
            {shown.map((p) => (
              <ProjectListRow key={p.id} p={p} now={now} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
