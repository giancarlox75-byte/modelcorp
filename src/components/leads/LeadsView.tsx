"use client";
import { LEAD_STATUS_LABEL } from "@/lib/leads/status";

import { useActionState, useEffect, useMemo, useState } from "react";
import { relTime, Stat, StatGrid, Pill } from "@/components/app/ui";
import { BUDGET_OPTIONS, FINANCING_OPTIONS, ROOM_OPTIONS, TIMELINE_OPTIONS, labelOf } from "@/lib/leadOptions";
import { touchInput } from "@/components/consult/ConsultHub";
import { ECOSYSTEM_LABEL, HOME_AGE_LABEL, INQUIRY_LABEL, SMART_FEATURE_LABEL, categoryLabel } from "@/lib/modernization";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

export interface LeadRow {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address_line1: string | null;
  city: string | null;
  region: string | null;
  postal_code: string | null;
  source: string | null;
  status: string;
  notes: string | null;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  room_type: string | null;
  timeline: string | null;
  budget_range: string | null;
  financing_interest: string | null;
  message: string | null;
  contact_consent_at: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_term: string | null;
  utm_content: string | null;
  gclid: string | null;
  fbclid: string | null;
  landing_path: string | null;
  referrer: string | null;
  appointments: { id: string; status: string; starts_at: string }[] | null;
  inquiry?: string | null;
  service_categories?: string[] | null;
  smart_home?: { features?: string[]; existing?: string | null; ecosystem?: string | null; package?: string | null; home_age?: string | null } | null;
  photo_paths?: string[] | null;
}

interface Actions {
  updateLead: (id: string, prev: State, form: FormData) => Promise<State>;
  scheduleLeadConsultation: (id: string, prev: State, form: FormData) => Promise<State>;
  startConsultation: (prev: State, form: FormData) => Promise<State>;
}

const STATUS_LABEL = LEAD_STATUS_LABEL;
const TABS: { k: string; l: string; match: (s: string) => boolean }[] = [
  { k: "open", l: "To follow up", match: (s) => s === "new" || s === "contacted" },
  { k: "scheduled", l: "Scheduled", match: (s) => s === "consult_scheduled" },
  { k: "active", l: "Design / estimate", match: (s) => ["consult_done", "design_in_progress", "proposal_sent", "negotiation"].includes(s) },
  { k: "won", l: "Contract signed", match: (s) => s === "won" },
  { k: "lost", l: "Lost", match: (s) => s === "lost" },
  { k: "all", l: "All", match: () => true },
];
const SOURCE_LABEL: Record<string, string> = { website: "Website", phone: "Phone", in_home: "In-home", referral: "Referral" };

export function channelOf(l: Pick<LeadRow, "source" | "gclid" | "fbclid" | "utm_source" | "utm_medium" | "referrer">): string {
  if (l.gclid) return "Google Ads";
  if (l.fbclid) return "Facebook / Instagram";
  if (l.utm_source) return [l.utm_source, l.utm_medium].filter(Boolean).join(" / ");
  if (l.referrer) {
    try {
      const h = new URL(l.referrer).hostname.replace(/^www\./, "");
      if (/google\./.test(h)) return "Google search";
      if (/bing\.|duckduckgo\.|yahoo\./.test(h)) return "Search";
      if (/facebook\.|instagram\.|fb\./.test(h)) return "Facebook / Instagram";
      return h;
    } catch {}
  }
  if (l.source === "website") return "Website (direct)";
  return SOURCE_LABEL[l.source ?? ""] ?? l.source ?? "Unknown";
}

export function LeadsView({ leads, team, actions }: { leads: LeadRow[]; team: { id: string; full_name: string | null }[]; actions: Actions }) {
  const [tab, setTab] = useState("open");
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const now = Date.now();

  const stats = useMemo(() => {
    const week = leads.filter((l) => now - new Date(l.created_at).getTime() < 7 * 864e5).length;
    const fresh = leads.filter((l) => l.status === "new").length;
    const web30 = leads.filter((l) => l.source === "website" && now - new Date(l.created_at).getTime() < 30 * 864e5);
    const channels = new Map<string, number>();
    for (const l of web30) channels.set(channelOf(l), (channels.get(channelOf(l)) ?? 0) + 1);
    const top = [...channels.entries()].sort((a, b) => b[1] - a[1])[0];
    const sched = leads.filter((l) => l.status === "consult_scheduled").length;
    return { week, fresh, web30: web30.length, top, sched };
  }, [leads, now]);

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.k, leads.filter((l) => t.match(l.status)).length])), [leads]);
  const rows = useMemo(() => {
    const t = TABS.find((x) => x.k === tab)!;
    const s = q.trim().toLowerCase();
    return leads.filter(
      (l) => t.match(l.status) && (!kind || (l.inquiry ?? "remodel") === kind) && (!s || [l.full_name, l.email, l.phone, l.city, l.postal_code, l.utm_campaign].some((v) => v?.toLowerCase().includes(s))),
    );
  }, [leads, tab, q, kind]);
  const open = leads.find((l) => l.id === openId) ?? null;

  return (
    <>
      <StatGrid>
        <Stat label="New, not yet contacted" value={stats.fresh} note={stats.fresh ? "call these first" : "all caught up"} />
        <Stat label="Leads this week" value={stats.week} note="all sources" />
        <Stat label="Website requests, 30 days" value={stats.web30} note={stats.top ? `top: ${stats.top[0]} (${stats.top[1]})` : "none yet"} />
        <Stat label="Consultations scheduled" value={stats.sched} note="awaiting visit" />
      </StatGrid>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {TABS.map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k)}
              className={`h-10 rounded-full border px-4 text-[13.5px] transition-colors ${tab === t.k ? "border-white bg-white text-black" : "border-line-strong text-white/70 hover:border-white/60"}`}
            >
              {t.l} <span className={tab === t.k ? "text-black/50" : "text-white/35"}>{counts[t.k]}</span>
            </button>
          ))}
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Request type" className="h-11 rounded-full border border-line-strong bg-ink px-4 text-[14px] outline-none focus:border-white">
          <option value="">All requests</option>
          {Object.entries(INQUIRY_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, ZIP, campaign" className="h-11 w-full rounded-full border border-line-strong bg-transparent px-5 text-[16px] outline-none placeholder:text-white/30 focus:border-white sm:w-80" />
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-[22px] border border-line">
        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center text-[14px] text-white/45">
            {leads.length === 0 ? "No leads yet. Requests from the website's booking form appear here automatically." : "Nothing in this view."}
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((l) => (
              <li key={l.id}>
                <button onClick={() => setOpenId(l.id)} className="grid w-full grid-cols-12 items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]">
                  <span className="col-span-12 min-w-0 sm:col-span-4">
                    <span className="block truncate text-[15px]">{l.full_name}</span>
                    <span className="block truncate text-[12.5px] text-white/45">{[l.phone, l.email].filter(Boolean).join(" · ") || "no contact info"}</span>
                  </span>
                  <span className="col-span-6 min-w-0 text-[13px] text-white/65 sm:col-span-3">
                    <span className="block truncate">
                      {l.inquiry && l.inquiry !== "remodel" ? <span className="mr-1.5 text-white">{INQUIRY_LABEL[l.inquiry]}</span> : null}
                      {labelOf(ROOM_OPTIONS, l.room_type) ?? (l.inquiry && l.inquiry !== "remodel" ? "" : "—")}
                    </span>
                    <span className="block truncate text-white/40">{[l.city, l.postal_code].filter(Boolean).join(" ") || "—"}</span>
                  </span>
                  <span className="col-span-6 min-w-0 truncate text-[13px] text-white/55 sm:col-span-2">{channelOf(l)}</span>
                  <span className="col-span-6 text-[12.5px] text-white/40 sm:col-span-1">{relTime(l.created_at)}</span>
                  <span className="col-span-6 text-right sm:col-span-2">
                    <Pill tone={l.status === "new" ? "solid" : l.status === "won" ? "ok" : l.status === "lost" ? "default" : "default"}>{STATUS_LABEL[l.status] ?? l.status}</Pill>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {open && <LeadDrawer key={open.id} lead={open} team={team} actions={actions} onClose={() => setOpenId(null)} />}
    </>
  );
}

function LeadDrawer({ lead, team, actions, onClose }: { lead: LeadRow; team: { id: string; full_name: string | null }[]; actions: Actions; onClose: () => void }) {
  const [saveState, save, saving] = useActionState(actions.updateLead.bind(null, lead.id), undefined);
  const [schedState, schedule, scheduling] = useActionState(actions.scheduleLeadConsultation.bind(null, lead.id), undefined);
  const [startState, start, starting] = useActionState(actions.startConsultation, undefined);
  const [tz, setTz] = useState(0);
  useEffect(() => setTz(new Date().getTimezoneOffset()), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const addr = [lead.address_line1, [lead.city, [lead.region, lead.postal_code].filter(Boolean).join(" ")].filter(Boolean).join(", ")].filter(Boolean).join(", ");
  const appts = (lead.appointments ?? []).slice().sort((a, b) => b.starts_at.localeCompare(a.starts_at));
  const roomDefault = ["bathroom", "kitchen", "basement", "living_room", "bedroom"].includes(lead.room_type ?? "") ? lead.room_type! : "bathroom";
  const attribution: [string, string | null][] = [
    ["Channel", channelOf(lead)],
    ["Campaign", lead.utm_campaign],
    ["Keyword / term", lead.utm_term],
    ["Ad / content", lead.utm_content],
    ["Landing page", lead.landing_path],
    ["Referrer", lead.referrer],
    ["Google click id", lead.gclid ? "recorded" : null],
    ["Meta click id", lead.fbclid ? "recorded" : null],
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-[560px] overflow-y-auto border-l border-line bg-ink-2 px-6 pb-16 pt-6 md:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="eyebrow">{SOURCE_LABEL[lead.source ?? ""] ?? lead.source ?? "Lead"} · {new Date(lead.created_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
            <h2 className="mt-3 truncate text-[28px] tracking-[-0.03em]">{lead.full_name}</h2>
            <a href={`/app/leads/${lead.id}`} className="mt-1 inline-block text-[13px] text-white/60 underline underline-offset-4 hover:text-white">
              Full customer profile and history →
            </a>
          </div>
          <button onClick={onClose} className="h-10 shrink-0 rounded-full border border-line-strong px-4 text-[13px] hover:border-white" aria-label="Close">
            Close
          </button>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          {lead.phone && (
            <a href={`tel:${lead.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[14px] font-medium text-black">
              Call {lead.phone}
            </a>
          )}
          {lead.phone && (
            <a href={`sms:${lead.phone.replace(/[^\d+]/g, "")}`} className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[14px] hover:border-white">
              Text
            </a>
          )}
          {lead.email && (
            <a href={`mailto:${lead.email}`} className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-[14px] hover:border-white">
              Email
            </a>
          )}
        </div>

        <Block title="Project">
          <Dl
            rows={[
              ["Request", lead.inquiry ? INQUIRY_LABEL[lead.inquiry] ?? lead.inquiry : null],
              ["Services", lead.service_categories?.length ? lead.service_categories.map((c) => categoryLabel(c)).join(", ") : null],
              ["Room", labelOf(ROOM_OPTIONS, lead.room_type)],
              ["Timeline", labelOf(TIMELINE_OPTIONS, lead.timeline)],
              ["Budget", labelOf(BUDGET_OPTIONS, lead.budget_range)],
              ["Financing", labelOf(FINANCING_OPTIONS, lead.financing_interest)],
              ["Address", addr || null],
              ["Email", lead.email],
              ["Contact consent", lead.contact_consent_at ? new Date(lead.contact_consent_at).toLocaleDateString() : null],
            ]}
          />
          {lead.smart_home && Object.keys(lead.smart_home).length > 0 && (
            <div className="mt-4 rounded-2xl border border-line px-4 py-3">
              <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">SmartLiving details</p>
              <Dl
                rows={[
                  ["Wants", lead.smart_home.features?.length ? lead.smart_home.features.map((f) => SMART_FEATURE_LABEL[f] ?? f).join(", ") : null],
                  ["Package", lead.smart_home.package ?? null],
                  ["Platform", lead.smart_home.ecosystem ? ECOSYSTEM_LABEL[lead.smart_home.ecosystem] ?? lead.smart_home.ecosystem : null],
                  ["Home age", lead.smart_home.home_age ? HOME_AGE_LABEL[lead.smart_home.home_age] ?? lead.smart_home.home_age : null],
                  ["Has now", lead.smart_home.existing ?? null],
                ]}
              />
            </div>
          )}
          {lead.photo_paths && lead.photo_paths.length > 0 && <p className="mt-3 text-[13px] text-white/55">{lead.photo_paths.length} photo{lead.photo_paths.length === 1 ? "" : "s"} attached: see the full profile.</p>}
          {lead.message && <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-line px-4 py-3 text-[14px] leading-relaxed text-white/75">{lead.message}</p>}
        </Block>

        <Block title="Follow-up">
          <form action={save} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-[13px] text-white/55">
                Status
                <select name="status" defaultValue={lead.status} className={`${touchInput} mt-1.5`}>
                  {Object.entries(STATUS_LABEL).map(([k, l]) => (
                    <option key={k} value={k} className="bg-ink">
                      {l}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-[13px] text-white/55">
                Owner
                <select name="assigned_to" defaultValue={lead.assigned_to ?? ""} className={`${touchInput} mt-1.5`}>
                  <option value="" className="bg-ink">
                    Unassigned
                  </option>
                  {team.map((t) => (
                    <option key={t.id} value={t.id} className="bg-ink">
                      {t.full_name ?? "Team member"}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block text-[13px] text-white/55">
              Internal notes
              <textarea name="notes" defaultValue={lead.notes ?? ""} rows={4} maxLength={4000} className={`${touchInput} mt-1.5`} placeholder="Called, left voicemail…" />
            </label>
            <div className="flex items-center gap-3">
              <button disabled={saving} className="h-11 rounded-full bg-white px-5 text-[14px] font-medium text-black disabled:opacity-60">
                {saving ? "Saving…" : "Save"}
              </button>
              {saveState?.ok && <span className="text-[13px] text-emerald-300">Saved</span>}
              {saveState?.error && <span className="text-[13px] text-red-300">{saveState.error}</span>}
            </div>
          </form>
        </Block>

        <Block title="Consultation">
          {appts.length > 0 && (
            <ul className="mb-5 space-y-2">
              {appts.map((a) => (
                <li key={a.id} className="flex justify-between rounded-xl border border-line px-4 py-2.5 text-[13.5px]">
                  <span>{new Date(a.starts_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                  <span className="text-white/45">{a.status.replace("_", " ")}</span>
                </li>
              ))}
            </ul>
          )}
          {schedState?.ok ? (
            <p className="rounded-xl border border-emerald-300/30 px-4 py-3 text-[14px] text-emerald-200">Scheduled. It&apos;s on the Consultations page.</p>
          ) : (
            <form action={schedule} className="space-y-3">
              <input type="hidden" name="tz_offset" value={tz} />
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-[13px] text-white/55">
                  Date
                  <input type="date" name="date" className={`${touchInput} mt-1.5`} />
                </label>
                <label className="block text-[13px] text-white/55">
                  Time
                  <input type="time" name="time" step={900} className={`${touchInput} mt-1.5`} />
                </label>
              </div>
              <input name="notes" placeholder="Note for the visit (optional)" className={touchInput} />
              <div className="flex items-center gap-3">
                <button disabled={scheduling} className="h-11 rounded-full border border-white px-5 text-[14px] disabled:opacity-60">
                  {scheduling ? "Scheduling…" : "Schedule visit"}
                </button>
                {schedState?.error && <span className="text-[13px] text-red-300">{schedState.error}</span>}
              </div>
            </form>
          )}
          <form action={start} className="mt-6 flex flex-wrap items-end gap-3 border-t border-line pt-5">
            <input type="hidden" name="lead_id" value={lead.id} />
            <label className="block flex-1 text-[13px] text-white/55">
              In the home now?
              <select name="room_type" defaultValue={roomDefault} className={`${touchInput} mt-1.5`}>
                {[
                  ["bathroom", "Bathroom"],
                  ["kitchen", "Kitchen"],
                  ["basement", "Basement"],
                  ["living_room", "Living room"],
                  ["bedroom", "Bedroom"],
                ].map(([v, l]) => (
                  <option key={v} value={v} className="bg-ink">
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={starting} className="h-[54px] rounded-2xl bg-white px-5 text-[14px] font-medium text-black disabled:opacity-60">
              {starting ? "Starting…" : "Start consultation"}
            </button>
            {startState?.error && <p className="w-full text-[13px] text-red-300">{startState.error}</p>}
          </form>
        </Block>

        <Block title="Where they came from">
          <Dl rows={attribution} />
        </Block>
      </aside>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <p className="eyebrow mb-4">{title}</p>
      {children}
    </section>
  );
}

function Dl({ rows }: { rows: [string, string | null][] }) {
  const shown = rows.filter(([, v]) => v);
  if (!shown.length) return <p className="text-[13.5px] text-white/40">Nothing recorded.</p>;
  return (
    <dl className="divide-y divide-line rounded-2xl border border-line">
      {shown.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-4 px-4 py-2.5 text-[13.5px]">
          <dt className="shrink-0 text-white/45">{k}</dt>
          <dd className="min-w-0 break-words text-right text-white/85">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
