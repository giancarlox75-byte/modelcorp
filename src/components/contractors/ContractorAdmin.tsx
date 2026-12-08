"use client";

import { useActionState, useState } from "react";
import { type InviteState, addCredential, createInvite, deleteCredential, reviewCredential, revokeInvite, saveContractorNotes, setContractorStatus } from "@/app/app/contractors/manage";
import type { JobState } from "@/app/app/jobsite/actions";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, SiteUpload, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "@/components/portal/Timeline";
import { Button, Notice, Spinner } from "@/components/ui/form";

export type Credential = {
  id: string;
  kind: string;
  number: string | null;
  issuer: string | null;
  expires_on: string | null;
  storage_path: string | null;
  reviewed: boolean;
  reviewed_at: string | null;
  review_note: string | null;
  created_at: string;
};

export const CRED_KIND: Record<string, string> = { license: "License", insurance: "Insurance certificate", bond: "Bond", workers_comp: "Workers' comp", w9: "W-9", other: "Other" };
const day = (d: string | null) => (d ? new Date(d.length === 10 ? d + "T12:00:00" : d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—");

export function credentialState(c: Credential, today: string) {
  if (c.expires_on && c.expires_on < today) return { l: "Expired", tone: "warn" as const };
  if (!c.storage_path) return { l: "No document", tone: "warn" as const };
  if (c.reviewed) return { l: "Reviewed", tone: "ok" as const };
  return { l: "Needs review", tone: "solid" as const };
}

/** Credentials with review controls (staff) or upload only (the contractor). */
export function CredentialsPanel({
  contractorId,
  userId,
  creds,
  urls,
  canReview,
  uploadFolder,
}: {
  contractorId: string;
  userId: string;
  creds: Credential[];
  urls: Record<string, string>;
  canReview: boolean;
  /** Where uploads go in the contractor-docs bucket. */
  uploadFolder: string;
}) {
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-[13px] text-white/50">
          {canReview ? "Open each document and check it against the details before marking it reviewed. Verification needs reviewed, unexpired insurance, and a reviewed license for general contractors and licensed trades." : "Upload your license, insurance certificate and other documents. Model Corp. reviews each one; any change sends it back for review."}
        </p>
        <button type="button" onClick={() => setAdding((a) => !a)} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
          {adding ? "Close" : "+ Document"}
        </button>
      </div>
      {adding && (
        <ActionForm action={addCredential.bind(null, contractorId)} submit="Save document" onDone={() => setAdding(false)} className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <Label>Type</Label>
              <select name="kind" className={inputCls}>
                {Object.entries(CRED_KIND).map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <Label>Expires</Label>
              <input type="date" name="expires_on" className={`${inputCls} [color-scheme:dark]`} />
            </label>
            <label className="block">
              <Label>Number</Label>
              <input name="number" maxLength={80} placeholder="License or policy number" className={inputCls} />
            </label>
            <label className="block">
              <Label>Issued by</Label>
              <input name="issuer" maxLength={160} placeholder="State board or insurance carrier" className={inputCls} />
            </label>
          </div>
          <div>
            <Label>Document</Label>
            <SiteUpload projectId="" userId={userId} name="file" folder={uploadFolder} bucket="contractor-docs" accept="application/pdf,image/*" label="Upload PDF or photo" max={1} />
          </div>
        </ActionForm>
      )}
      {creds.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-white/15 p-6 text-center text-[13.5px] text-white/45">No documents yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-white/10 rounded-2xl border border-white/10">
          {creds.map((c) => {
            const st = credentialState(c, today);
            return (
              <li key={c.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[14.5px]">{CRED_KIND[c.kind] ?? c.kind}</p>
                    <p className="text-[12.5px] text-white/45">{[c.number && `#${c.number}`, c.issuer, `expires ${day(c.expires_on)}`].filter(Boolean).join(" · ")}</p>
                    {c.reviewed && c.reviewed_at && <p className="text-[12px] text-white/35">Reviewed {day(c.reviewed_at)}</p>}
                    {c.review_note && <p className="mt-1 text-[12.5px] text-white/60">Note: {c.review_note}</p>}
                  </div>
                  <Pill tone={st.tone}>{st.l}</Pill>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  {c.storage_path && urls[c.storage_path] && (
                    <a href={urls[c.storage_path]} target="_blank" rel="noreferrer" className="text-[12.5px] text-white/70 underline underline-offset-4 hover:text-white">
                      Open document
                    </a>
                  )}
                  {canReview && c.storage_path && (
                    <button type="button" onClick={() => setOpen(open === c.id ? null : c.id)} className="text-[12.5px] text-white/60 hover:text-white">
                      {c.reviewed ? "Change review" : "Review"}
                    </button>
                  )}
                  <RunButton run={() => deleteCredential(contractorId, c.id)} confirm="Delete this document?">
                    Delete
                  </RunButton>
                </div>
                {open === c.id && (
                  <div className="mt-3 grid gap-3 border-t border-white/10 pt-3 sm:grid-cols-2">
                    <ActionForm action={reviewCredential.bind(null, contractorId, c.id, true)} submit="I checked it: mark reviewed" onDone={() => setOpen(null)}>
                      <p className="text-[12.5px] text-white/50">Confirm the name, number, coverage and dates on the document match.</p>
                      <input name="note" maxLength={1000} placeholder="Note (optional)" className={inputCls} />
                    </ActionForm>
                    <ActionForm action={reviewCredential.bind(null, contractorId, c.id, false)} submit="Not acceptable" submitVariant="outline" onDone={() => setOpen(null)}>
                      <input name="note" required maxLength={1000} placeholder="What's wrong (the contractor sees this)" className={inputCls} />
                    </ActionForm>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function StatusControls({ contractorId, status, checks }: { contractorId: string; status: string; checks: { l: string; ok: boolean }[] }) {
  const ready = checks.every((c) => c.ok);
  return (
    <div>
      <ul className="space-y-1.5">
        {checks.map((c) => (
          <li key={c.l} className="flex items-center gap-2.5 text-[13.5px]">
            <span className={`grid h-4 w-4 place-items-center rounded-full border text-[10px] ${c.ok ? "border-white bg-white text-black" : "border-white/30"}`}>{c.ok ? "✓" : ""}</span>
            <span className={c.ok ? "text-white/80" : "text-white/50"}>{c.l}</span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap gap-2">
        {status !== "verified" && (
          <RunButton run={() => setContractorStatus(contractorId, "verified")} className={`h-10 rounded-full px-4 text-[13px] font-medium ${ready ? "bg-white text-black" : "border border-white/20 text-white/60"}`}>
            Verify
          </RunButton>
        )}
        {status !== "suspended" && status !== "pending" && (
          <RunButton run={() => setContractorStatus(contractorId, "suspended")} confirm="Suspend this contractor? They keep their login but shouldn't get new work." className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
            Suspend
          </RunButton>
        )}
        {status !== "rejected" && (
          <RunButton run={() => setContractorStatus(contractorId, "rejected")} confirm="Reject this contractor?" className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
            Reject
          </RunButton>
        )}
        {status !== "pending" && (
          <RunButton run={() => setContractorStatus(contractorId, "pending")} className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
            Back to pending
          </RunButton>
        )}
      </div>
    </div>
  );
}

export function InvitePanel({ contractorId, invites, hasLogin }: { contractorId: string | null; invites: { id: string; email: string | null; expires_at: string; accepted_at: string | null; business_name?: string | null }[]; hasLogin: boolean }) {
  const [state, run, pending] = useActionState<InviteState, FormData>(createInvite.bind(null, contractorId), undefined);
  const [copied, setCopied] = useState(false);
  if (hasLogin) return <p className="text-[13.5px] text-white/55">This company has a portal login.</p>;
  const open = invites.filter((i) => !i.accepted_at && new Date(i.expires_at) > new Date());
  return (
    <div>
      <p className="text-[13px] text-white/50">Create a link and send it to the contractor by text or email. Opening it lets them create a login (or sign in) that&apos;s linked to {contractorId ? "this company" : "a new company record"}. Links expire after 14 days.</p>
      <form action={run} className="mt-3 flex flex-wrap gap-2">
        {!contractorId && <input name="business_name" required maxLength={160} placeholder="Company name" className={`${inputCls} w-auto flex-1`} />}
        <input name="email" type="email" maxLength={200} placeholder="Their email (for your records)" className={`${inputCls} w-auto flex-1`} />
        <Button type="submit" disabled={pending} className="h-11">
          {pending && <Spinner />}
          Create link
        </Button>
      </form>
      {state?.error && (
        <div className="mt-3">
          <Notice tone="error">{state.error}</Notice>
        </div>
      )}
      {state?.link && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-white/20 p-3">
          <code className="min-w-0 flex-1 break-all text-[12.5px] text-white/80">{state.link}</code>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard.writeText(state.link!).then(() => setCopied(true));
            }}
            className="h-9 rounded-full bg-white px-4 text-[12.5px] font-medium text-black"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      )}
      {open.length > 0 && (
        <ul className="mt-4 space-y-1.5 text-[12.5px] text-white/50">
          {open.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3">
              <span>
                {i.business_name ? `${i.business_name} · ` : ""}
                {i.email ?? "Link"} · expires {day(i.expires_at)}
              </span>
              <RunButton run={() => revokeInvite(contractorId, i.id)}>Revoke</RunButton>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function NotesForm({ contractorId, body }: { contractorId: string; body: string }) {
  return (
    <ActionForm action={saveContractorNotes.bind(null, contractorId)} submit="Save notes" submitVariant="outline" successText="Saved.">
      <textarea name="body" rows={4} maxLength={8000} defaultValue={body} placeholder="Internal only. Rates, references, reliability, anything the team should know." className={inputCls} />
    </ActionForm>
  );
}
