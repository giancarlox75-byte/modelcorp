"use client";

import { useState } from "react";
import { addWalkthroughItem, deleteWalkthroughItem, markWalkthroughFixed, openWarranty, reviewWalkthroughItem, signoffWalkthrough, updateWarranty } from "@/app/app/portal/actions";
import { WALK_STATUS, WARRANTY_STATUS, dateTime, longDate, type Signoff, type WalkItem, type WarrantyRow } from "@/lib/portal/types";
import { Pill } from "@/components/app/ui";
import { ActionForm, Label, Photos, SiteUpload, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "./Timeline";

export function Closeout({
  projectId,
  userId,
  staff,
  customer,
  projectStatus,
  items,
  signoff,
  warranty,
  urls,
  signerDefault,
}: {
  projectId: string;
  userId: string;
  staff: boolean;
  customer: boolean;
  projectStatus: string;
  items: WalkItem[];
  signoff: Signoff;
  warranty: WarrantyRow[];
  urls: Record<string, string>;
  signerDefault: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const toggle = (k: string) => setOpen(open === k ? null : k);
  const underway = ["in_progress", "final_inspection", "completed"].includes(projectStatus);
  const remaining = items.filter((i) => i.status !== "accepted").length;
  const canAdd = underway && !signoff && (staff || customer);

  return (
    <div className="space-y-10">
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Final walkthrough</p>
            <p className="mt-2 max-w-xl text-[13.5px] text-white/50">
              {signoff
                ? `Signed off by ${signoff.signer_name} on ${dateTime(signoff.signed_at)}.`
                : underway
                  ? "Walk the finished space and list anything that needs attention. We fix each item, you check it and accept it, then you sign off."
                  : "The walkthrough list opens once work is underway."}
            </p>
          </div>
          {canAdd && (
            <button type="button" onClick={() => toggle("add")} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
              {open === "add" ? "Close" : "+ Item"}
            </button>
          )}
        </div>
        {open === "add" && (
          <ActionForm action={addWalkthroughItem.bind(null, projectId, staff)} submit="Add to list" onDone={() => setOpen(null)} className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
            <label className="block">
              <Label>What needs attention</Label>
              <input name="title" required minLength={2} maxLength={200} placeholder="e.g. Grout gap at the tub corner" className={inputCls} />
            </label>
            <label className="block">
              <Label hint="optional">Details</Label>
              <textarea name="detail" rows={2} maxLength={2000} className={inputCls} />
            </label>
            <div>
              <Label>Photos</Label>
              <SiteUpload projectId={projectId} userId={userId} />
            </div>
          </ActionForm>
        )}
        {items.length > 0 && (
          <ul className="mt-4 space-y-3">
            {items.map((i) => (
              <li key={i.id} className="rounded-2xl border border-white/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className={`text-[15px] font-medium ${i.status === "accepted" ? "text-white/50 line-through decoration-white/30" : ""}`}>{i.title}</p>
                  <Pill tone={i.status === "accepted" ? "ok" : i.status === "fixed" ? "solid" : "warn"}>{WALK_STATUS[i.status]}</Pill>
                </div>
                {i.detail && <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] text-white/65">{i.detail}</p>}
                {i.staff_note && <p className="mt-1.5 text-[13px] text-white/55">Model Corp.: {i.staff_note}</p>}
                <Photos paths={i.photo_paths} urls={urls} />
                {staff && i.status === "open" && !signoff && (
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <button type="button" onClick={() => toggle(`f${i.id}`)} className="h-9 rounded-full bg-white px-4 text-[12.5px] font-medium text-black">
                      Mark fixed
                    </button>
                    <RunButton run={() => deleteWalkthroughItem(projectId, i.id)} confirm="Remove this item?">
                      Remove
                    </RunButton>
                  </div>
                )}
                {open === `f${i.id}` && (
                  <ActionForm action={markWalkthroughFixed.bind(null, projectId, i.id)} submit="Mark fixed" onDone={() => setOpen(null)} className="mt-3">
                    <input name="staff_note" maxLength={2000} placeholder="What was done (the homeowner sees this)" className={inputCls} />
                  </ActionForm>
                )}
                {customer && i.status === "fixed" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <ActionForm action={reviewWalkthroughItem.bind(null, projectId, i.id, true)} submit="Looks good, accept" />
                    <button type="button" onClick={() => toggle(`r${i.id}`)} className="h-11 rounded-full border border-white/25 px-5 text-[14px] hover:border-white">
                      Not fixed
                    </button>
                  </div>
                )}
                {open === `r${i.id}` && (
                  <ActionForm action={reviewWalkthroughItem.bind(null, projectId, i.id, false)} submit="Reopen" submitVariant="outline" onDone={() => setOpen(null)} className="mt-3">
                    <input name="note" maxLength={500} placeholder="What still needs work" className={inputCls} />
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
        {customer && underway && !signoff && (
          <div className="mt-5 rounded-2xl border border-white/10 p-4 sm:p-6">
            <p className="text-[14.5px] font-medium">Sign off the walkthrough</p>
            <p className="mt-1 text-[13px] text-white/50">{remaining ? `${remaining} item${remaining === 1 ? "" : "s"} still to accept before you can sign off.` : "Everything on the list is accepted. Signing off confirms the work is complete; your warranty still applies."}</p>
            {remaining === 0 && (
              <ActionForm action={signoffWalkthrough.bind(null, projectId)} submit="Sign off" className="mt-4">
                <label className="block">
                  <Label>Type your full name</Label>
                  <input name="signer_name" required minLength={2} maxLength={120} defaultValue={signerDefault} className={inputCls} />
                </label>
                <fieldset>
                  <Label hint="optional">How did we do?</Label>
                  <div className="flex flex-wrap gap-2">
                    {[5, 4, 3, 2, 1].map((n) => (
                      <label key={n} className="cursor-pointer rounded-full border border-white/15 px-3.5 py-1.5 text-[13px] has-[:checked]:border-white has-[:checked]:bg-white has-[:checked]:text-black">
                        <input type="radio" name="rating" value={n} className="sr-only" />
                        {n} {n === 5 ? "· excellent" : n === 1 ? "· poor" : ""}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <input name="note" maxLength={2000} placeholder="Comments (optional)" className={inputCls} />
              </ActionForm>
            )}
          </div>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="eyebrow">Warranty</p>
            <p className="mt-2 max-w-xl text-[13.5px] text-white/50">{projectStatus === "completed" ? "Something not right after the job is done? Tell us here with photos." : "Warranty requests open once the project is complete."}</p>
          </div>
          {customer && projectStatus === "completed" && (
            <button type="button" onClick={() => toggle("warranty")} className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black">
              {open === "warranty" ? "Close" : "+ Warranty request"}
            </button>
          )}
        </div>
        {open === "warranty" && (
          <ActionForm action={openWarranty.bind(null, projectId)} submit="Send request" onDone={() => setOpen(null)} className="mt-4 rounded-2xl border border-white/10 p-4 sm:p-6">
            <label className="block">
              <Label>What&apos;s wrong</Label>
              <input name="title" required minLength={2} maxLength={200} placeholder="e.g. Slow drip under the vanity" className={inputCls} />
            </label>
            <label className="block">
              <Label>Details</Label>
              <textarea name="description" required rows={3} maxLength={4000} placeholder="When did it start? Where exactly?" className={inputCls} />
            </label>
            <div>
              <Label>Photos</Label>
              <SiteUpload projectId={projectId} userId={userId} />
            </div>
          </ActionForm>
        )}
        {warranty.length > 0 && (
          <ul className="mt-4 space-y-3">
            {warranty.map((w) => (
              <li key={w.id} className="rounded-2xl border border-white/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[15px] font-medium">{w.title}</p>
                    <p className="text-[12px] text-white/40">
                      Opened {dateTime(w.created_at)}
                      {w.scheduled_on ? ` · scheduled ${longDate(w.scheduled_on)}` : ""}
                    </p>
                  </div>
                  <Pill tone={w.status === "resolved" ? "ok" : w.status === "submitted" ? "warn" : w.status === "scheduled" ? "solid" : "default"}>{WARRANTY_STATUS[w.status]}</Pill>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-[13.5px] text-white/70">{w.description}</p>
                {w.staff_note && <p className="mt-2 text-[13px] text-white/55">Model Corp.: {w.staff_note}</p>}
                <Photos paths={w.photo_paths} urls={urls} />
                {staff && (
                  <>
                    <button type="button" onClick={() => toggle(`w${w.id}`)} className="mt-3 text-[12.5px] text-white/50 hover:text-white">
                      {open === `w${w.id}` ? "Close" : "Update status"}
                    </button>
                    {open === `w${w.id}` && (
                      <ActionForm action={updateWarranty.bind(null, projectId, w.id)} submit="Save" onDone={() => setOpen(null)} className="mt-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <select name="status" defaultValue={w.status} className={inputCls}>
                            {Object.entries(WARRANTY_STATUS).map(([k, l]) => (
                              <option key={k} value={k}>
                                {l}
                              </option>
                            ))}
                          </select>
                          <input type="date" name="scheduled_on" defaultValue={w.scheduled_on ?? ""} className={`${inputCls} [color-scheme:dark]`} />
                        </div>
                        <textarea name="staff_note" rows={2} maxLength={3000} defaultValue={w.staff_note ?? ""} placeholder="Note to the homeowner" className={inputCls} />
                      </ActionForm>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
