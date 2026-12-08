"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { addUnavailability, deleteEvent, deleteUnavailability, saveEvent, setEventStatus, type EventState } from "@/app/app/calendar/actions";
import { EVENT_KINDS, EVENT_KIND_LABEL, type CalEvent, type CalMilestone, type CalOff } from "@/lib/calendar";
import { ActionForm, Label, inputCls } from "@/components/jobsite/kit";
import { RunButton } from "@/components/portal/Timeline";
import { Button, Notice, Spinner } from "@/components/ui/form";

type View = "month" | "week" | "day";
type Item =
  | { type: "event"; at: number; e: CalEvent }
  | { type: "milestone"; at: number; m: CalMilestone }
  | { type: "off"; at: number; o: CalOff };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const hhmm = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function rangeFor(view: View, anchor: Date) {
  if (view === "day") return { start: anchor, days: 1 };
  if (view === "week") return { start: addDays(anchor, -anchor.getDay()), days: 7 };
  const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  return { start: addDays(first, -first.getDay()), days: 42 };
}

export function CalendarView({
  view,
  anchor,
  staff,
  myContractorId,
  events,
  milestones,
  daysOff,
  team,
  contractors,
  projects,
}: {
  view: View;
  anchor: string;
  staff: boolean;
  myContractorId: string | null;
  events: CalEvent[];
  milestones: CalMilestone[];
  daysOff: CalOff[];
  team: { id: string; full_name: string | null }[];
  contractors: { id: string; business_name: string }[];
  projects: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [editing, setEditing] = useState<CalEvent | "new" | null>(null);
  const [newDate, setNewDate] = useState<string | null>(null);
  const [offOpen, setOffOpen] = useState(false);
  const [who, setWho] = useState<string>("all");
  const a = fromYmd(anchor);
  const today = ymd(new Date());
  const { start, days } = rangeFor(view, a);
  const people = useMemo(() => new Map(team.map((t) => [t.id, t.full_name ?? "Team"])), [team]);
  const subs = useMemo(() => new Map(contractors.map((c) => [c.id, c.business_name])), [contractors]);

  // Group everything by local day.
  const byDay = useMemo(() => {
    const m = new Map<string, Item[]>();
    const push = (k: string, it: Item) => (m.get(k) ?? m.set(k, []).get(k)!).push(it);
    for (const e of events) {
      if (who !== "all" && e.assigned_to !== who && e.contractor_id !== who) continue;
      const s = new Date(e.starts_at);
      const end = e.ends_at ? new Date(e.ends_at) : s;
      // Multi-day events show on each day they cover (capped).
      for (let d = new Date(s.getFullYear(), s.getMonth(), s.getDate()), i = 0; d <= end && i < 60; d = addDays(d, 1), i++) push(ymd(d), { type: "event", at: s.getTime(), e });
    }
    if (who === "all") for (const ms of milestones) push(ms.planned_on, { type: "milestone", at: fromYmd(ms.planned_on).getTime(), m: ms });
    for (const o of daysOff) {
      if (who !== "all" && o.contractor_id !== who) continue;
      for (let d = fromYmd(o.starts_on), i = 0; ymd(d) <= o.ends_on && i < 60; d = addDays(d, 1), i++) push(ymd(d), { type: "off", at: d.getTime(), o });
    }
    for (const list of m.values()) list.sort((x, y) => (x.type === "off" ? -1 : y.type === "off" ? 1 : x.at - y.at));
    return m;
  }, [events, milestones, daysOff, who]);

  const go = (v: View, d: Date) => router.push(`/app/calendar?view=${v}&date=${ymd(d)}`);
  const step = (dir: number) => go(view, view === "month" ? new Date(a.getFullYear(), a.getMonth() + dir, 1) : addDays(a, dir * (view === "week" ? 7 : 1)));
  const title =
    view === "month"
      ? a.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : view === "week"
        ? `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${addDays(start, 6).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
        : a.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  const label = (e: CalEvent) => e.title || [EVENT_KIND_LABEL[e.kind] ?? e.kind, e.lead_name ?? e.project_name].filter(Boolean).join(" · ");
  const chip = (it: Item, compact: boolean) => {
    if (it.type === "off")
      return (
        <div key={`o${it.o.id}`} className="truncate rounded-md border border-dashed border-amber-200/30 px-1.5 py-0.5 text-[11px] text-amber-100/70">
          Off · {it.o.name ?? "Contractor"}
        </div>
      );
    if (it.type === "milestone")
      return (
        <Link key={`m${it.m.id}`} href={`/app/projects/${it.m.project_id}/progress`} className="block truncate rounded-md border border-white/10 px-1.5 py-0.5 text-[11px] text-white/55 hover:text-white">
          ◆ {it.m.title}
          {!compact && it.m.project_name ? ` · ${it.m.project_name}` : ""}
        </Link>
      );
    const e = it.e;
    const dead = e.status === "cancelled" || e.status === "no_show";
    return (
      <button
        key={`e${e.id}`}
        type="button"
        onClick={() => (staff ? setEditing(e) : setEditing(e))}
        className={`block w-full truncate rounded-md px-1.5 py-0.5 text-left text-[11.5px] ${dead ? "text-white/30 line-through" : e.status === "completed" ? "bg-white/[0.06] text-white/60" : "bg-white text-black"}`}
      >
        {!e.all_day && <span className="font-mono text-[10px] opacity-60">{time(e.starts_at)} </span>}
        {label(e)}
      </button>
    );
  };

  if (!ready) return <div className="mt-8 h-[60vh] animate-pulse rounded-3xl border border-line" />;

  const cells = Array.from({ length: days }, (_, i) => addDays(start, i));
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button onClick={() => step(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-line-strong text-white/70 hover:text-white" aria-label="Previous">
            ‹
          </button>
          <button onClick={() => go(view, new Date())} className="h-10 rounded-full border border-line-strong px-4 text-[13px] text-white/70 hover:text-white">
            Today
          </button>
          <button onClick={() => step(1)} className="grid h-10 w-10 place-items-center rounded-full border border-line-strong text-white/70 hover:text-white" aria-label="Next">
            ›
          </button>
          <h2 className="ml-2 text-[18px] font-medium">{title}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {staff && (
            <select value={who} onChange={(e) => setWho(e.target.value)} className="h-10 max-w-[220px] rounded-full border border-line-strong bg-transparent px-3 text-[13px] text-white/75" aria-label="Show">
              <option value="all">Everyone</option>
              <optgroup label="Team">
                {team.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name ?? "Team member"}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Contractors">
                {contractors.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
          <div className="flex rounded-full border border-line-strong p-0.5">
            {(["month", "week", "day"] as View[]).map((v) => (
              <button key={v} onClick={() => go(v, a)} className={`h-9 rounded-full px-3.5 text-[13px] capitalize ${view === v ? "bg-white text-black" : "text-white/60 hover:text-white"}`}>
                {v}
              </button>
            ))}
          </div>
          {(staff || myContractorId) && (
            <button onClick={() => setOffOpen((o) => !o)} className="h-10 rounded-full border border-line-strong px-4 text-[13px] text-white/70 hover:text-white">
              Days off
            </button>
          )}
          {staff && (
            <button
              onClick={() => {
                setNewDate(view === "month" ? (ymd(a).slice(0, 7) === today.slice(0, 7) ? today : ymd(a)) : ymd(a));
                setEditing("new");
              }}
              className="h-10 rounded-full bg-white px-4 text-[13px] font-medium text-black"
            >
              + Event
            </button>
          )}
        </div>
      </div>

      {offOpen && <DaysOff staff={staff} contractors={contractors} daysOff={daysOff} myContractorId={myContractorId} />}
      {editing && (
        <EventPanel
          key={editing === "new" ? `new-${newDate}` : editing.id}
          event={editing === "new" ? null : editing}
          date={newDate ?? today}
          staff={staff}
          team={team}
          contractors={contractors}
          projects={projects}
          people={people}
          subs={subs}
          onClose={() => setEditing(null)}
        />
      )}

      {view === "month" ? (
        <div className="mt-5 overflow-hidden rounded-3xl border border-line">
          <div className="grid grid-cols-7 border-b border-line bg-white/[0.02]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div key={d} className="px-2 py-2 font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const k = ymd(d);
              const list = byDay.get(k) ?? [];
              const out = d.getMonth() !== a.getMonth();
              return (
                <div key={k} className={`min-h-[92px] border-b border-r border-line p-1.5 sm:min-h-[118px] ${out ? "bg-white/[0.015]" : ""}`}>
                  <button
                    onClick={() => (staff ? (setNewDate(k), setEditing("new")) : go("day", d))}
                    onDoubleClick={() => go("day", d)}
                    className={`mb-1 grid h-6 w-6 place-items-center rounded-full text-[12px] ${k === today ? "bg-white font-medium text-black" : out ? "text-white/25" : "text-white/60 hover:text-white"}`}
                    title={staff ? "Add an event on this day (double-click to open the day)" : "Open this day"}
                  >
                    {d.getDate()}
                  </button>
                  <div className="space-y-0.5">
                    {list.slice(0, 3).map((it) => chip(it, true))}
                    {list.length > 3 && (
                      <button onClick={() => go("day", d)} className="px-1 text-[11px] text-white/45 hover:text-white">
                        +{list.length - 3} more
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className={`mt-5 grid gap-3 ${view === "week" ? "md:grid-cols-7" : ""}`}>
          {cells.map((d) => {
            const k = ymd(d);
            const list = byDay.get(k) ?? [];
            return (
              <div key={k} className="min-h-[120px] rounded-2xl border border-line p-3">
                <button onClick={() => go("day", d)} className="flex w-full items-baseline justify-between gap-2 text-left">
                  <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">{d.toLocaleDateString("en-US", { weekday: "short" })}</span>
                  <span className={`text-[15px] ${k === today ? "font-semibold" : "text-white/70"}`}>{d.getDate()}</span>
                </button>
                <div className="mt-2 space-y-1.5">
                  {list.length === 0 && <p className="text-[12px] text-white/25">Nothing scheduled</p>}
                  {list.map((it) =>
                    it.type === "event" && view === "day" ? (
                      <button key={it.e.id} onClick={() => setEditing(it.e)} className="block w-full rounded-xl border border-line p-3 text-left hover:border-white/30">
                        <p className="font-mono text-[11px] text-white/45">
                          {it.e.all_day ? "All day" : `${time(it.e.starts_at)}${it.e.ends_at ? ` – ${time(it.e.ends_at)}` : ""}`} · {EVENT_KIND_LABEL[it.e.kind] ?? it.e.kind}
                          {it.e.status !== "scheduled" && ` · ${it.e.status.replace("_", " ")}`}
                        </p>
                        <p className="mt-1 text-[14.5px]">{label(it.e)}</p>
                        <p className="mt-0.5 text-[12.5px] text-white/50">{[it.e.assigned_to && people.get(it.e.assigned_to), it.e.contractor_id && subs.get(it.e.contractor_id), it.e.location].filter(Boolean).join(" · ")}</p>
                      </button>
                    ) : (
                      chip(it, view === "week")
                    ),
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-[12px] text-white/35">Times show in your device&apos;s timezone. ◆ marks project milestones; dashed entries are contractor days off.</p>
    </div>
  );
}

function EventPanel({
  event,
  date,
  staff,
  team,
  contractors,
  projects,
  people,
  subs,
  onClose,
}: {
  event: CalEvent | null;
  date: string;
  staff: boolean;
  team: { id: string; full_name: string | null }[];
  contractors: { id: string; business_name: string }[];
  projects: { id: string; name: string }[];
  people: Map<string, string>;
  subs: Map<string, string>;
  onClose: () => void;
}) {
  const [state, run, pending] = useActionState<EventState, FormData>(saveEvent.bind(null, event?.id ?? null), undefined);
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [force, setForce] = useState(false);
  const tz = new Date().getTimezoneOffset();
  useEffect(() => {
    if (state?.ok) onClose();
  }, [state, onClose]);
  useEffect(() => {
    if (state?.conflicts) setForce(false);
  }, [state]);

  if (!staff && event) {
    return (
      <div className="mt-5 rounded-3xl border border-line-strong p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/45">{EVENT_KIND_LABEL[event.kind] ?? event.kind}</p>
            <p className="mt-1 text-[17px]">{event.title || event.project_name || "Scheduled visit"}</p>
            <p className="mt-1 text-[13.5px] text-white/60">
              {new Date(event.starts_at).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              {event.ends_at && ` – ${time(event.ends_at)}`}
            </p>
            {event.location && <p className="text-[13.5px] text-white/60">{event.location}</p>}
            {event.notes && <p className="mt-2 whitespace-pre-wrap text-[13.5px] text-white/70">{event.notes}</p>}
          </div>
          <button onClick={onClose} className="text-[13px] text-white/50 hover:text-white">
            Close
          </button>
        </div>
      </div>
    );
  }

  const d0 = event ? ymd(new Date(event.starts_at)) : date;
  return (
    <form action={run} className="mt-5 space-y-4 rounded-3xl border border-line-strong p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[16px] font-medium">{event ? "Edit event" : "New event"}</p>
        <button type="button" onClick={onClose} className="text-[13px] text-white/50 hover:text-white">
          Close
        </button>
      </div>
      <input type="hidden" name="tz_offset" value={tz} />
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <Label>Type</Label>
          <select name="kind" defaultValue={event?.kind ?? "site_verify"} className={inputCls}>
            {EVENT_KINDS.map((k) => (
              <option key={k} value={k}>
                {EVENT_KIND_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="block sm:col-span-2">
          <Label hint="optional">Title</Label>
          <input name="title" maxLength={200} defaultValue={event?.title ?? ""} placeholder="e.g. Tile delivery, rough plumbing inspection" className={inputCls} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="block">
          <Label>Date</Label>
          <input type="date" name="date" required defaultValue={d0} className={`${inputCls} [color-scheme:dark]`} />
        </label>
        {allDay ? (
          <label className="block">
            <Label hint="optional">Through</Label>
            <input type="date" name="end_date" defaultValue={event?.ends_at ? ymd(new Date(event.ends_at)) : ""} className={`${inputCls} [color-scheme:dark]`} />
          </label>
        ) : (
          <>
            <label className="block">
              <Label>Starts</Label>
              <input type="time" name="start_time" required defaultValue={event ? hhmm(event.starts_at) : "09:00"} className={`${inputCls} [color-scheme:dark]`} />
            </label>
            <label className="block">
              <Label>Ends</Label>
              <input type="time" name="end_time" required defaultValue={event?.ends_at ? hhmm(event.ends_at) : "10:00"} className={`${inputCls} [color-scheme:dark]`} />
            </label>
          </>
        )}
        <label className="flex items-end gap-2 pb-3 text-[13.5px] text-white/70">
          <input type="checkbox" name="all_day" checked={allDay} onChange={(e) => setAllDay(e.target.checked)} className="h-4 w-4 accent-white" />
          All day
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block">
          <Label>Project</Label>
          <select name="project_id" defaultValue={event?.project_id ?? ""} className={inputCls}>
            <option value="">None</option>
            {event?.project_id && !projects.some((p) => p.id === event.project_id) && <option value={event.project_id}>{event.project_name ?? "Current project"}</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <Label>Team member</Label>
          <select name="assigned_to" defaultValue={event?.assigned_to ?? ""} className={inputCls}>
            <option value="">Nobody</option>
            {team.map((t) => (
              <option key={t.id} value={t.id}>
                {t.full_name ?? "Team member"}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <Label>Contractor</Label>
          <select name="contractor_id" defaultValue={event?.contractor_id ?? ""} className={inputCls}>
            <option value="">None</option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <Label hint="optional">Location</Label>
        <input name="location" maxLength={300} defaultValue={event?.location ?? ""} className={inputCls} />
      </label>
      <label className="block">
        <Label hint="optional">Notes</Label>
        <textarea name="notes" rows={2} maxLength={2000} defaultValue={event?.notes ?? ""} className={inputCls} />
      </label>
      <label className="flex items-center gap-2 text-[13.5px] text-white/70">
        <input type="checkbox" name="visible_to_customer" defaultChecked={event?.visible_to_customer ?? true} className="h-4 w-4 accent-white" />
        The homeowner can see this on their project (and is told if it moves or is cancelled)
      </label>

      {state?.conflicts && state.conflicts.length > 0 && (
        <div className="rounded-2xl border border-amber-200/30 bg-amber-200/[0.04] p-4">
          <p className="text-[13.5px] font-medium text-amber-100">Scheduling conflict</p>
          <ul className="mt-2 space-y-1 text-[13px] text-white/70">
            {state.conflicts.map((c) => (
              <li key={c.kind + c.id}>
                {c.who}: {c.kind === "unavailable" ? `marked unavailable (${c.title})` : `${c.title}, ${time(c.starts_at)} – ${time(c.ends_at)}`}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[12.5px] text-white/50">Change the time or person, or save anyway.</p>
        </div>
      )}
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={pending} className="h-11" onClick={() => setForce(false)}>
          {pending && !force && <Spinner />}
          {event ? "Save changes" : "Schedule"}
        </Button>
        {state?.conflicts && state.conflicts.length > 0 && (
          <Button type="submit" name="force" value="1" variant="outline" disabled={pending} className="h-11" onClick={() => setForce(true)}>
            {pending && force && <Spinner />}
            Save anyway
          </Button>
        )}
        {event && (
          <>
            <span className="text-[12px] text-white/35">
              {[event.assigned_to && people.get(event.assigned_to), event.contractor_id && subs.get(event.contractor_id)].filter(Boolean).join(" · ")}
            </span>
            <span className="flex-1" />
            {event.status === "scheduled" && (
              <RunButton run={() => setEventStatus(event.id, "completed")} className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
                Mark done
              </RunButton>
            )}
            {event.status !== "cancelled" ? (
              <RunButton run={() => setEventStatus(event.id, "cancelled")} confirm="Cancel this event? The contractor and (if visible) homeowner are notified." className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
                Cancel event
              </RunButton>
            ) : (
              <RunButton run={() => setEventStatus(event.id, "scheduled")} className="h-10 rounded-full border border-white/20 px-4 text-[13px] hover:border-white">
                Restore
              </RunButton>
            )}
            <RunButton run={() => deleteEvent(event.id)} confirm="Delete this event permanently?">
              Delete
            </RunButton>
          </>
        )}
      </div>
    </form>
  );
}

function DaysOff({ staff, contractors, daysOff, myContractorId }: { staff: boolean; contractors: { id: string; business_name: string }[]; daysOff: CalOff[]; myContractorId: string | null }) {
  const today = ymd(new Date());
  const list = daysOff.filter((o) => o.ends_on >= today && (staff || o.contractor_id === myContractorId)).sort((x, y) => x.starts_on.localeCompare(y.starts_on));
  return (
    <div className="mt-5 grid gap-5 rounded-3xl border border-line-strong p-5 sm:p-6 lg:grid-cols-2">
      <ActionForm action={addUnavailability} submit="Add days off" submitVariant="outline">
        <p className="text-[14px] font-medium">{staff ? "Contractor days off" : "Days you can't work"}</p>
        {staff && (
          <select name="contractor_id" required defaultValue="" className={inputCls}>
            <option value="" disabled>
              Contractor
            </option>
            {contractors.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </select>
        )}
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <Label>From</Label>
            <input type="date" name="starts_on" required className={`${inputCls} [color-scheme:dark]`} />
          </label>
          <label className="block">
            <Label>Through</Label>
            <input type="date" name="ends_on" className={`${inputCls} [color-scheme:dark]`} />
          </label>
        </div>
        <input name="note" maxLength={300} placeholder="Reason (optional)" className={inputCls} />
      </ActionForm>
      <div>
        <p className="text-[14px] font-medium">Upcoming</p>
        {list.length === 0 ? (
          <p className="mt-2 text-[13px] text-white/45">None.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {list.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                <span>
                  {staff && <span className="text-white/80">{o.name} · </span>}
                  <span className="text-white/60">
                    {fromYmd(o.starts_on).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                    {o.ends_on !== o.starts_on && ` – ${fromYmd(o.ends_on).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
                    {o.note && ` · ${o.note}`}
                  </span>
                </span>
                <RunButton run={() => deleteUnavailability(o.id)}>Remove</RunButton>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
