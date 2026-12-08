"use client";

import Link from "next/link";
import { useState } from "react";
import { decideDesign, requestDesignApproval } from "@/app/app/portal/actions";
import { dateTime, type DesignApproval, type DesignVersion } from "@/lib/portal/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "./Timeline";

export function DesignApprovals({
  projectId,
  staff,
  customer,
  versions,
  approvals,
  approvedId,
  signerDefault,
}: {
  projectId: string;
  staff: boolean;
  customer: boolean;
  versions: DesignVersion[];
  approvals: DesignApproval[];
  approvedId: string | null;
  signerDefault: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const name = (id: string) => versions.find((v) => v.id === id)?.name ?? "Design";
  const waiting = versions.filter((v) => v.approval_requested_at);

  return (
    <div className="space-y-8">
      {customer && waiting.length > 0 && (
        <div className="rounded-2xl border border-white/40 bg-white/[0.04] p-4 sm:p-6">
          <p className="eyebrow">Waiting for you</p>
          {waiting.map((v) => (
            <div key={v.id} className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[16px] font-medium">{v.name}</p>
                  <p className="text-[12.5px] text-white/45">Sent {dateTime(v.approval_requested_at!)}</p>
                </div>
                <Link href={`/app/projects/${projectId}/studio?return=${encodeURIComponent(`/app/projects/${projectId}/progress?tab=design`)}`} className="h-10 rounded-full border border-white/25 px-4 text-[13px] leading-10 hover:border-white">
                  View in 3D →
                </Link>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" onClick={() => setOpen(open === `a${v.id}` ? null : `a${v.id}`)} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black">
                  Approve
                </button>
                <button type="button" onClick={() => setOpen(open === `c${v.id}` ? null : `c${v.id}`)} className="h-11 rounded-full border border-white/25 px-5 text-[14px] hover:border-white">
                  Request changes
                </button>
              </div>
              {open === `a${v.id}` && (
                <ActionForm action={decideDesign.bind(null, projectId, v.id, true)} submit="Approve this design" onDone={() => setOpen(null)} className="mt-4">
                  <p className="text-[13px] text-white/55">Approving tells us to price and plan this design. The price and scope become final only in the signed contract.</p>
                  <label className="block">
                    <Label>Type your full name</Label>
                    <input name="signer_name" required minLength={2} maxLength={120} defaultValue={signerDefault} className={inputCls} />
                  </label>
                  <input name="note" placeholder="Note (optional)" maxLength={3000} className={inputCls} />
                </ActionForm>
              )}
              {open === `c${v.id}` && (
                <ActionForm action={decideDesign.bind(null, projectId, v.id, false)} submit="Send change request" submitVariant="outline" onDone={() => setOpen(null)} className="mt-4">
                  <label className="block">
                    <Label>What would you like changed?</Label>
                    <textarea name="note" required rows={3} maxLength={3000} className={inputCls} />
                  </label>
                  <label className="block">
                    <Label>Your name</Label>
                    <input name="signer_name" required minLength={2} maxLength={120} defaultValue={signerDefault} className={inputCls} />
                  </label>
                </ActionForm>
              )}
            </div>
          ))}
        </div>
      )}

      <div>
        <p className="eyebrow">Saved designs</p>
        {versions.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-white/15 p-8 text-center text-[14px] text-white/45">
            No saved designs yet. {staff || customer ? <Link href={`/app/projects/${projectId}/studio`} className="underline underline-offset-4">Open the 3D studio</Link> : null}
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10">
            {versions.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-[14.5px]">{v.name}</p>
                  <p className="text-[12px] text-white/40">Saved {dateTime(v.created_at)}</p>
                </div>
                <div className="flex items-center gap-3">
                  {v.id === approvedId ? <Pill tone="ok">Approved</Pill> : v.approval_requested_at ? <Pill tone="warn">Awaiting approval</Pill> : null}
                  {staff && v.id !== approvedId && !v.approval_requested_at && (
                    <RunButton run={() => requestDesignApproval(projectId, v.id)} className="h-9 rounded-full border border-white/20 px-4 text-[12.5px] hover:border-white">
                      Send for approval
                    </RunButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <p className="eyebrow">Approval history</p>
        {approvals.length === 0 ? (
          <p className="mt-3 text-[13.5px] text-white/45">No decisions yet.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {approvals.map((a) => (
              <li key={a.id} className="rounded-2xl border border-white/10 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[14px]">
                    <span className="font-medium">{a.signer_name}</span> {a.decision === "approved" ? "approved" : "asked for changes to"} “{name(a.version_id)}”
                  </p>
                  <Pill tone={a.decision === "approved" ? "ok" : "warn"}>{a.decision === "approved" ? "Approved" : "Changes"}</Pill>
                </div>
                <p className="mt-1 font-mono text-[11px] text-white/40">{dateTime(a.decided_at)}</p>
                {a.note && <p className="mt-2 whitespace-pre-wrap text-[13.5px] text-white/70">{a.note}</p>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
