"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteDocument, saveDocuments, setDocumentVisibility } from "@/app/app/portal/actions";
import { DOC_KINDS, DOC_KIND_LABEL, DOC_VISIBILITY, fileName, longDate } from "@/lib/portal/types";
import { ActionForm, Label, SiteUpload, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "./Timeline";

export type CenterDoc = { id: string; project_id: string; project_name: string; kind: string; title: string | null; storage_path: string; visibility: string; size_bytes: number | null; created_at: string; uploader: string | null };

const size = (b: number | null) => (b == null ? "" : b > 1e6 ? `${(b / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1e3))} KB`);

/** Upload to any project: pick the project first, then the files go in that project's documents folder. */
export function UploadAnywhere({ userId, projects }: { userId: string; projects: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [pid, setPid] = useState("");
  const [n, setN] = useState(0);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
        {open ? "Close" : "+ Upload"}
      </button>
      {open && (
        <div className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <label className="block">
            <Label>Project</Label>
            <select value={pid} onChange={(e) => setPid(e.target.value)} className={inputCls}>
              <option value="">Choose a project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {pid && (
            <ActionForm key={`${pid}-${n}`} action={saveDocuments.bind(null, pid)} submit="Save documents" onDone={() => setN((x) => x + 1)} successText="Saved." className="mt-4">
              <SiteUpload projectId={pid} userId={userId} name="files" folder="docs" accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx,.dwg,.dxf" label="Choose files" />
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block">
                  <Label>Type</Label>
                  <select name="kind" className={inputCls}>
                    {DOC_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {DOC_KIND_LABEL[k]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <Label>Who can see it</Label>
                  <select name="visibility" className={inputCls}>
                    {Object.entries(DOC_VISIBILITY).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.l} ({v.hint})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <Label hint="single file">Title</Label>
                  <input name="title" maxLength={200} className={inputCls} />
                </label>
              </div>
            </ActionForm>
          )}
        </div>
      )}
    </div>
  );
}

export function DocList({ docs, urls }: { docs: CenterDoc[]; urls: Record<string, string> }) {
  if (docs.length === 0) return <p className="mt-6 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[13.5px] text-white/45">No documents match.</p>;
  return (
    <ul className="mt-6 divide-y divide-white/10 rounded-2xl border border-white/10">
      {docs.map((d) => (
        <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate text-[14.5px]">
              {urls[d.storage_path] ? (
                <a href={urls[d.storage_path]} target="_blank" rel="noreferrer" className="hover:underline">
                  {d.title || fileName(d.storage_path)}
                </a>
              ) : (
                d.title || fileName(d.storage_path)
              )}
            </p>
            <p className="text-[12px] text-white/45">
              <Link href={`/app/projects/${d.project_id}/progress?tab=documents`} className="hover:text-white">
                {d.project_name}
              </Link>
              {` · ${DOC_KIND_LABEL[d.kind] ?? d.kind} · ${longDate(d.created_at)}`}
              {d.uploader && ` · ${d.uploader}`}
              {d.size_bytes != null && ` · ${size(d.size_bytes)}`}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <select
              defaultValue={d.visibility}
              onChange={(e) => setDocumentVisibility(d.project_id, d.id, e.target.value)}
              className="h-9 rounded-full border border-white/15 bg-transparent px-3 text-[12.5px] text-white/75"
              aria-label="Who can see it"
            >
              {Object.entries(DOC_VISIBILITY).map(([k, v]) => (
                <option key={k} value={k} className="bg-black">
                  {v.l}
                </option>
              ))}
            </select>
            <RunButton run={() => deleteDocument(d.project_id, d.id)} confirm="Delete this document? The file is removed too.">
              Delete
            </RunButton>
          </div>
        </li>
      ))}
    </ul>
  );
}
