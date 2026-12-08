"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createLead, deleteInteraction, logInteraction, updateLead, updateLeadContact, type LeadActionState } from "@/app/app/leads/actions";
import { CRM_KIND, LEAD_STATUSES, LEAD_STATUS_LABEL } from "@/lib/leads/status";
import { Label, inputCls } from "@/components/jobsite/kit";
import { Button, Notice, Spinner } from "@/components/ui/form";
import { useRouter } from "next/navigation";

function Form({ action, children, submit, reset, variant = "primary", onDone }: { action: (s: LeadActionState, f: FormData) => Promise<LeadActionState>; children: React.ReactNode; submit: string; reset?: boolean; variant?: "primary" | "outline"; onDone?: (s: LeadActionState) => void }) {
  const [state, run, pending] = useActionState<LeadActionState, FormData>(action, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (state?.ok) {
      if (reset) ref.current?.reset();
      done.current?.(state);
    }
  }, [state, reset]);
  return (
    <form ref={ref} action={run} className="space-y-3">
      {children}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && !reset && !onDone && <Notice>Saved.</Notice>}
      <Button type="submit" variant={variant} disabled={pending} className="h-11">
        {pending && <Spinner />}
        {submit}
      </Button>
    </form>
  );
}

export type Lead = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  status: string;
  notes: string | null;
  assigned_to: string | null;
};

export function ContactForm({ lead }: { lead: Lead }) {
  return (
    <Form action={updateLeadContact.bind(null, lead.id)} submit="Save contact" variant="outline">
      <ContactFields lead={lead} />
    </Form>
  );
}

function ContactFields({ lead }: { lead?: Lead }) {
  return (
    <>
      <label className="block">
        <Label>Name</Label>
        <input name="full_name" required maxLength={160} defaultValue={lead?.full_name} className={inputCls} />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <Label>Phone</Label>
          <input name="phone" type="tel" maxLength={40} defaultValue={lead?.phone ?? ""} className={inputCls} />
        </label>
        <label className="block">
          <Label>Email</Label>
          <input name="email" type="email" maxLength={200} defaultValue={lead?.email ?? ""} className={inputCls} />
        </label>
      </div>
      <label className="block">
        <Label>Property address</Label>
        <input name="address_line1" maxLength={200} defaultValue={lead?.address_line1 ?? ""} className={inputCls} />
      </label>
      <div className="grid grid-cols-3 gap-3">
        <input name="city" placeholder="City" maxLength={100} defaultValue={lead?.city ?? ""} className={inputCls} />
        <input name="region" placeholder="State" maxLength={60} defaultValue={lead?.region ?? ""} className={inputCls} />
        <input name="postal_code" placeholder="ZIP" maxLength={20} defaultValue={lead?.postal_code ?? ""} className={inputCls} />
      </div>
    </>
  );
}

export function StatusForm({ lead, team }: { lead: Lead; team: { id: string; full_name: string | null }[] }) {
  return (
    <Form action={updateLead.bind(null, lead.id)} submit="Save" variant="outline">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <Label>Status</Label>
          <select name="status" defaultValue={lead.status} className={inputCls}>
            {LEAD_STATUSES.map((s) => (
              <option key={s} value={s}>
                {LEAD_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <Label>Owner</Label>
          <select name="assigned_to" defaultValue={lead.assigned_to ?? ""} className={inputCls}>
            <option value="">Unassigned</option>
            {team.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name ?? "Team member"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <Label>Internal notes</Label>
        <textarea name="notes" rows={3} maxLength={4000} defaultValue={lead.notes ?? ""} className={inputCls} />
      </label>
    </Form>
  );
}

export function LogInteraction({ leadId }: { leadId: string }) {
  const [tz, setTz] = useState(0);
  useEffect(() => setTz(new Date().getTimezoneOffset()), []);
  return (
    <Form action={logInteraction.bind(null, leadId)} submit="Add to history" reset>
      <input type="hidden" name="tz_offset" value={tz} />
      <div className="grid gap-3 sm:grid-cols-3">
        <select name="kind" defaultValue="call" className={inputCls} aria-label="Type">
          {Object.entries(CRM_KIND).map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
        <select name="direction" defaultValue="outbound" className={inputCls} aria-label="Direction">
          <option value="outbound">We reached out</option>
          <option value="inbound">They reached out</option>
          <option value="">Not applicable</option>
        </select>
        <input type="datetime-local" name="occurred_at" className={`${inputCls} [color-scheme:dark]`} aria-label="When (defaults to now)" />
      </div>
      <textarea name="summary" required rows={3} maxLength={5000} placeholder="What was discussed, what they asked for, next steps" className={inputCls} />
      <label className="flex flex-wrap items-center gap-3 text-[13px] text-white/60">
        Follow up on
        <input type="date" name="follow_up_on" className={`${inputCls} w-auto [color-scheme:dark]`} />
      </label>
    </Form>
  );
}

export function DeleteInteraction({ leadId, id }: { leadId: string; id: string }) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      disabled={pending}
      onClick={async () => {
        if (!confirm("Delete this entry?")) return;
        setPending(true);
        await deleteInteraction(leadId, id);
        setPending(false);
      }}
      className="text-[12px] text-white/35 hover:text-white"
    >
      Delete
    </button>
  );
}

export function NewCustomer() {
  const router = useRouter();
  return (
    <Form action={createLead} submit="Add customer" onDone={(s) => s && "id" in s && s.id && router.push(`/app/leads/${s.id}`)}>
      <ContactFields />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <Label>Source</Label>
          <select name="source" defaultValue="phone" className={inputCls}>
            <option value="phone">Phone call</option>
            <option value="referral">Referral</option>
            <option value="in_home">In person</option>
            <option value="website">Website</option>
            <option value="other">Other</option>
          </select>
        </label>
      </div>
      <label className="block">
        <Label hint="optional">What they asked about</Label>
        <textarea name="inquiry" rows={2} maxLength={5000} className={inputCls} />
      </label>
    </Form>
  );
}
