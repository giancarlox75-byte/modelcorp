"use client";

import Link from "next/link";
import { useState } from "react";
import { deleteDocument, saveDocuments, setDocumentVisibility } from "@/app/app/portal/actions";
import { DOC_KINDS, DOC_KIND_LABEL, DOC_VISIBILITY, fileName, longDate, type DocRow } from "@/lib/portal/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, SiteUpload, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "./Timeline";

export function Documents({
  projectId,
  userId,
  staff,
  docs,
  urls,
  proposalHref,
}: {
  projectId: string;
  userId: string;
  staff: boolean;
  docs: DocRow[];
  urls: Record<string, string>;
  /** The signed (or latest sent) proposal, shown as a document. */
  proposalHref: string | null;
}) {
  const [adding, setAdding] = useState(false);
  return (
    <div>
      {staff && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-[13.5px] text-white/50">Contracts, permits, inspections, drawings and warranties. Choose who can see each file; internal files stay with staff.</p>
          <button type="button" onClick={() => setAdding((a) => !a)} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
            {adding ? "Close" : "+ Upload"}
          </button>
        </div>
      )}
      {adding && (
        <ActionForm action={saveDocuments.bind(null, projectId)} submit="Save documents" onDone={() => setAdding(false)} className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
          <SiteUpload projectId={projectId} userId={userId} name="files" folder="docs" accept="application/pdf,image/*,.doc,.docx,.xls,.xlsx,.dwg,.dxf" label="Choose files" />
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
      <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
        {proposalHref && (
          <li className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[14.5px]">Proposal and contract</p>
              <p className="text-[12px] text-white/40">Signed online · print or save as PDF from the page</p>
            </div>
            <Link href={proposalHref} className="text-[13px] text-white/70 underline-offset-4 hover:text-white hover:underline">
              Open →
            </Link>
          </li>
        )}
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <p className="truncate text-[14.5px]">{d.title || fileName(d.storage_path)}</p>
              <p className="text-[12px] text-white/40">
                {DOC_KIND_LABEL[d.kind] ?? d.kind} · {longDate(d.created_at)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {staff ? (
                <select defaultValue={d.visibility} onChange={(e) => setDocumentVisibility(projectId, d.id, e.target.value)} className="rounded-full border border-white/15 bg-black px-3 py-1.5 text-[12px]" aria-label="Who can see it">
                  {Object.entries(DOC_VISIBILITY).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.l}
                    </option>
                  ))}
                </select>
              ) : (
                <Pill>{DOC_KIND_LABEL[d.kind] ?? d.kind}</Pill>
              )}
              {urls[d.storage_path] && (
                <a href={urls[d.storage_path]} target="_blank" rel="noreferrer" download className="text-[13px] text-white/70 underline-offset-4 hover:text-white hover:underline">
                  Download
                </a>
              )}
              {staff && (
                <RunButton run={() => deleteDocument(projectId, d.id)} confirm="Delete this document for everyone?">
                  Delete
                </RunButton>
              )}
            </div>
          </li>
        ))}
        {!proposalHref && docs.length === 0 && <li className="p-8 text-center text-[14px] text-white/45">No documents yet.</li>}
      </ul>
    </div>
  );
}
