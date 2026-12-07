"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

export interface HubAppointment {
  id: string;
  status: string;
  starts_at: string;
  started_at: string | null;
  completed_at: string | null;
  location: string | null;
  notes: string | null;
  projectId: string | null;
  customer: string;
  phone: string | null;
  city: string | null;
  projectName: string | null;
  roomType: string | null;
}

export interface HubLead {
  id: string;
  full_name: string;
  phone: string | null;
  city: string | null;
  status: string;
  created_at: string;
}

export interface HubActions {
  startConsultation: (prev: State, form: FormData) => Promise<State>;
  scheduleConsultation: (prev: State, form: FormData) => Promise<State>;
  beginScheduled: (appointmentId: string, roomType: string) => Promise<State>;
  cancelAppointment: (appointmentId: string, status: "cancelled" | "no_show") => Promise<State>;
}

/** 16px+ text so iPad Safari doesn't zoom into fields. */
export const touchInput = "w-full rounded-2xl border border-line-strong bg-transparent px-4 py-3.5 text-[16px] text-white placeholder:text-white/25 outline-none transition-colors focus:border-white";

export const ROOMS = [
  { k: "bathroom", l: "Bathroom", ready: true },
  { k: "kitchen", l: "Kitchen", ready: false },
  { k: "basement", l: "Basement", ready: false },
  { k: "bedroom", l: "Bedroom", ready: false },
  { k: "living_room", l: "Living room", ready: false },
] as const;

export function TF({ label, error, children, className = "" }: { label: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block min-w-0 ${className}`}>
      <span className="mb-2 block font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">{label}</span>
      {children}
      {error && <span className="mt-1.5 block text-[13px] text-red-300">{error}</span>}
    </label>
  );
}

export function CustomerFields({ fe, initial }: { fe: Record<string, string>; initial?: Partial<Record<string, string | null>> }) {
  const v = (k: string) => initial?.[k] ?? "";
  return (
    <div className="grid gap-3 md:grid-cols-6">
      <TF label="Customer name" error={fe.full_name} className="md:col-span-3">
        <input name="full_name" defaultValue={v("full_name")} autoComplete="off" className={touchInput} maxLength={160} />
      </TF>
      <TF label="Phone" error={fe.phone} className="md:col-span-3">
        <input name="phone" type="tel" defaultValue={v("phone")} autoComplete="off" className={touchInput} maxLength={40} />
      </TF>
      <TF label="Email" error={fe.email} className="md:col-span-6">
        <input name="email" type="email" defaultValue={v("email")} autoComplete="off" autoCapitalize="off" className={touchInput} maxLength={200} />
      </TF>
      <TF label="Street address" error={fe.address_line1} className="md:col-span-6">
        <input name="address_line1" defaultValue={v("address_line1")} autoComplete="off" className={touchInput} maxLength={200} />
      </TF>
      <TF label="City" error={fe.city} className="md:col-span-3">
        <input name="city" defaultValue={v("city")} autoComplete="off" className={touchInput} maxLength={120} />
      </TF>
      <TF label="State" error={fe.region} className="md:col-span-1">
        <input name="region" defaultValue={v("region")} autoComplete="off" className={touchInput} maxLength={60} />
      </TF>
      <TF label="ZIP" error={fe.postal_code} className="md:col-span-2">
        <input name="postal_code" inputMode="numeric" defaultValue={v("postal_code")} autoComplete="off" className={touchInput} maxLength={20} />
      </TF>
    </div>
  );
}

const dayKey = (iso: string) => new Date(iso).toDateString();
function dayLabel(iso: string) {
  const d = new Date(iso);
  const t = new Date();
  const diff = Math.round((new Date(d.toDateString()).getTime() - new Date(t.toDateString()).getTime()) / 864e5);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
}
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

export function ConsultHub({ active, upcoming, done, leads, openNew, actions }: { active: HubAppointment[]; upcoming: HubAppointment[]; done: HubAppointment[]; leads: HubLead[]; openNew: boolean; actions: HubActions }) {
  const [panel, setPanel] = useState<"start" | "schedule" | null>(openNew ? "start" : null);
  const groups = useMemo(() => {
    const m = new Map<string, HubAppointment[]>();
    for (const a of upcoming) m.set(dayKey(a.starts_at), [...(m.get(dayKey(a.starts_at)) ?? []), a]);
    return [...m.entries()];
  }, [upcoming]);

  return (
    <div className="space-y-8">
      <div className="grid gap-3 sm:grid-cols-2">
        <button onClick={() => setPanel(panel === "start" ? null : "start")} className={`flex h-24 flex-col items-start justify-center rounded-[22px] px-6 text-left transition-colors ${panel === "start" ? "bg-white text-black" : "bg-white text-black hover:bg-white/90"}`}>
          <span className="text-[19px] font-medium tracking-tight">Start a consultation now</span>
          <span className="mt-1 text-[13px] text-black/55">You&apos;re at the customer&apos;s home</span>
        </button>
        <button onClick={() => setPanel(panel === "schedule" ? null : "schedule")} className={`flex h-24 flex-col items-start justify-center rounded-[22px] border px-6 text-left transition-colors ${panel === "schedule" ? "border-white" : "border-line-strong hover:border-white/60"}`}>
          <span className="text-[19px] tracking-tight">Book a consultation</span>
          <span className="mt-1 text-[13px] text-white/45">Schedule a home visit for later</span>
        </button>
      </div>

      {panel === "start" && <StartPanel leads={leads} action={actions.startConsultation} onCancel={() => setPanel(null)} />}
      {panel === "schedule" && <SchedulePanel action={actions.scheduleConsultation} onDone={() => setPanel(null)} />}

      {active.length > 0 && (
        <section>
          <p className="eyebrow mb-3">In progress</p>
          <div className="grid gap-3 md:grid-cols-2">
            {active.map((a) => (
              <Link key={a.id} href={`/app/consult/${a.id}`} className="group flex items-center justify-between gap-4 rounded-[22px] border border-white/60 bg-ink-2 px-6 py-5 transition-colors hover:bg-ink-3">
                <div className="min-w-0">
                  <p className="truncate text-[17px] tracking-tight">{a.customer}</p>
                  <p className="mt-1 truncate text-[13px] text-white/45">
                    {a.projectName ?? "Consultation"}
                    {a.started_at ? ` · started ${time(a.started_at)}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-[14px]">Resume →</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <p className="eyebrow mb-3">Upcoming · next 30 days</p>
        {groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
            <p className="text-[16px] tracking-tight">Nothing booked</p>
            <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-white/45">Booked home visits show here, ready to start with one tap when you arrive.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {groups.map(([k, rows]) => (
              <div key={k}>
                <p className="mb-2 text-[14px] text-white/60">{dayLabel(rows[0].starts_at)}</p>
                <ul className="divide-y divide-line overflow-hidden rounded-[22px] border border-line bg-ink-2">
                  {rows.map((a) => (
                    <UpcomingRow key={a.id} a={a} actions={actions} />
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {done.length > 0 && (
        <section>
          <p className="eyebrow mb-3">Recently completed</p>
          <ul className="divide-y divide-line overflow-hidden rounded-[22px] border border-line bg-ink-2">
            {done.map((a) => (
              <li key={a.id}>
                <Link href={a.projectId ? `/app/projects/${a.projectId}` : `/app/consult/${a.id}`} className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="truncate text-[15px]">{a.customer}</p>
                    <p className="truncate text-[12.5px] text-white/40">{a.projectName ?? "Consultation"}</p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-white/40">{a.completed_at ? new Date(a.completed_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : ""}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function UpcomingRow({ a, actions }: { a: HubAppointment; actions: HubActions }) {
  const [room, setRoom] = useState(a.roomType ?? "bathroom");
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<State>) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if (r?.error) setErr(r.error);
    });
  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4 md:px-6">
      <div className="w-20 shrink-0">
        <p className="text-[16px] tabular-nums">{time(a.starts_at)}</p>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[16px] tracking-tight">{a.customer}</p>
        <p className="truncate text-[13px] text-white/45">
          {[a.location, a.phone].filter(Boolean).join(" · ") || "No address"}
          {a.notes ? ` · ${a.notes}` : ""}
        </p>
        {err && <p className="mt-1 text-[13px] text-red-300">{err}</p>}
      </div>
      <div className="flex items-center gap-2">
        {!a.projectId && (
          <select value={room} onChange={(e) => setRoom(e.target.value)} aria-label="Room" className="h-11 rounded-full border border-line-strong bg-ink-2 px-4 text-[14px]">
            {ROOMS.map((r) => (
              <option key={r.k} value={r.k}>
                {r.l}
              </option>
            ))}
          </select>
        )}
        <button disabled={pending} onClick={() => run(() => actions.beginScheduled(a.id, room))} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black disabled:opacity-50">
          {pending ? "Starting…" : "Start"}
        </button>
        <select
          value=""
          disabled={pending}
          onChange={(e) => {
            const v = e.target.value as "cancelled" | "no_show";
            if (v && window.confirm(v === "no_show" ? "Mark as no-show?" : "Cancel this consultation?")) run(() => actions.cancelAppointment(a.id, v));
          }}
          aria-label="More"
          className="h-11 w-11 appearance-none rounded-full border border-line-strong bg-ink-2 text-center text-[16px] text-white/60"
        >
          <option value="">⋯</option>
          <option value="cancelled">Cancel</option>
          <option value="no_show">No-show</option>
        </select>
      </div>
    </li>
  );
}

function StartPanel({ leads, action, onCancel }: { leads: HubLead[]; action: HubActions["startConsultation"]; onCancel: () => void }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [mode, setMode] = useState<"new" | "existing">("new");
  const [q, setQ] = useState("");
  const [leadId, setLeadId] = useState("");
  const [room, setRoom] = useState("bathroom");
  const fe = state?.fieldErrors ?? {};
  const matches = leads.filter((l) => !q || `${l.full_name} ${l.phone ?? ""} ${l.city ?? ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 8);

  return (
    <form action={formAction} className="space-y-6 rounded-[24px] border border-line-strong bg-ink-2 p-5 md:p-7">
      <div className="flex gap-1 rounded-full border border-line p-1 text-[14px] sm:w-fit">
        {(["new", "existing"] as const).map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} className={`h-11 flex-1 rounded-full px-5 sm:flex-none ${mode === m ? "bg-white text-black" : "text-white/60"}`}>
            {m === "new" ? "New customer" : "Existing customer"}
          </button>
        ))}
      </div>

      {mode === "new" ? (
        <CustomerFields fe={fe} />
      ) : (
        <div>
          <input type="hidden" name="lead_id" value={leadId} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, phone or city" className={touchInput} />
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {matches.length === 0 && <li className="px-5 py-4 text-[14px] text-white/40">No customers match.</li>}
            {matches.map((l) => (
              <li key={l.id}>
                <button type="button" onClick={() => setLeadId(l.id)} className={`flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left ${leadId === l.id ? "bg-white text-black" : "hover:bg-white/[0.04]"}`}>
                  <span className="truncate text-[15px]">{l.full_name}</span>
                  <span className={`truncate text-[13px] ${leadId === l.id ? "text-black/55" : "text-white/40"}`}>{[l.city, l.phone].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <fieldset>
        <legend className="mb-2 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">Room</legend>
        <input type="hidden" name="room_type" value={room} />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {ROOMS.map((r) => (
            <button key={r.k} type="button" onClick={() => setRoom(r.k)} className={`flex h-16 flex-col items-center justify-center rounded-2xl border text-[15px] ${room === r.k ? "border-white bg-white text-black" : "border-line-strong text-white/75"}`}>
              {r.l}
              {!r.ready && <span className={`text-[10.5px] ${room === r.k ? "text-black/50" : "text-white/35"}`}>photos &amp; AI only</span>}
            </button>
          ))}
        </div>
      </fieldset>

      {state?.error && <p className="rounded-2xl border border-red-400/40 px-4 py-3 text-[14px] text-red-200">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending || (mode === "existing" && !leadId)} className="h-14 rounded-full bg-white px-8 text-[16px] font-medium text-black disabled:opacity-40">
          {pending ? "Starting…" : "Begin consultation →"}
        </button>
        <button type="button" onClick={onCancel} className="h-14 px-5 text-[15px] text-white/55">
          Cancel
        </button>
      </div>
    </form>
  );
}

function SchedulePanel({ action, onDone }: { action: HubActions["scheduleConsultation"]; onDone: () => void }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [tz, setTz] = useState(0);
  useEffect(() => setTz(new Date().getTimezoneOffset()), []);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  const fe = state?.fieldErrors ?? {};
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
  return (
    <form action={formAction} className="space-y-6 rounded-[24px] border border-line-strong bg-ink-2 p-5 md:p-7">
      <input type="hidden" name="tz_offset" value={tz} />
      <CustomerFields fe={fe} />
      <div className="grid gap-3 md:grid-cols-6">
        <TF label="Date" error={fe.date} className="md:col-span-2">
          <input type="date" name="date" min={today} className={touchInput} />
        </TF>
        <TF label="Time" error={fe.time} className="md:col-span-2">
          <input type="time" name="time" step={900} className={touchInput} />
        </TF>
        <TF label="Lead source" error={fe.source} className="md:col-span-2">
          <select name="source" defaultValue="phone" className={`${touchInput} appearance-none bg-ink-2`}>
            <option value="phone">Phone call</option>
            <option value="website">Website</option>
            <option value="referral">Referral</option>
            <option value="rep">Sales rep</option>
            <option value="event">Home show / event</option>
            <option value="other">Other</option>
          </select>
        </TF>
        <TF label="Notes" className="md:col-span-6">
          <input name="notes" placeholder="What they mentioned on the call" className={touchInput} maxLength={2000} />
        </TF>
      </div>
      {state?.error && <p className="rounded-2xl border border-red-400/40 px-4 py-3 text-[14px] text-red-200">{state.error}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="h-14 rounded-full bg-white px-8 text-[16px] font-medium text-black disabled:opacity-40">
          {pending ? "Booking…" : "Book consultation"}
        </button>
        <button type="button" onClick={onDone} className="h-14 px-5 text-[15px] text-white/55">
          Cancel
        </button>
      </div>
    </form>
  );
}
