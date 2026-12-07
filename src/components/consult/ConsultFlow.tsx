"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Workspace, type WSAnalysis, type WSPhoto, type WSRedesign } from "@/components/project/Workspace";
import { PhotoUploader } from "@/components/project/PhotoUploader";
import { Notice, Spinner } from "@/components/ui/form";
import { CustomerFields, TF, touchInput } from "./ConsultHub";
import { CHANGES, FINISHES, PALETTES, STYLES, TIMELINES, briefIsEmpty, briefSummary, conceptPrompts, type Brief } from "@/lib/consult/brief";
import { MEASUREMENT_LABEL, ROOM_LABEL, SOURCE_LABEL, feetInches, type MeasurementRow } from "@/lib/projects/types";

type State = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> } | undefined;

export const STEPS = [
  { k: "customer", l: "Customer" },
  { k: "photos", l: "Photos" },
  { k: "measure", l: "Measure" },
  { k: "wishes", l: "Wishes" },
  { k: "concepts", l: "Concepts" },
  { k: "design", l: "3D design" },
  { k: "wrap", l: "Wrap-up" },
] as const;
export type FlowStep = (typeof STEPS)[number]["k"];
export const STEP_KEYS: FlowStep[] = STEPS.map((s) => s.k);

export interface FlowProps {
  appointment: { id: string; status: string; startedAt: string | null; outcome: string | null };
  lead: { id: string; full_name: string; email: string | null; phone: string | null; address_line1: string | null; city: string | null; region: string | null; postal_code: string | null } | null;
  project: { id: string; name: string; roomType: string; budgetMin: number | null; budgetMax: number | null; brief: Brief };
  workspace: { photos: WSPhoto[]; analyses: WSAnalysis[]; redesigns: WSRedesign[]; measurements: MeasurementRow[] };
  design: { versions: number; estimateCents: number | null };
  ai: { analysis: boolean; redesign: boolean };
  initialStep: FlowStep;
  actions: {
    updateCustomer: ((prev: State, form: FormData) => Promise<State>) | null;
    saveBrief: (brief: Brief, budgetMin: string, budgetMax: string) => Promise<State>;
    saveMeasurements: (dims: Record<string, { feet: number; inches: number } | null>) => Promise<State>;
    complete: (outcome: string) => Promise<State>;
  };
}

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const RANK: Record<MeasurementRow["source"], number> = { verified: 3, manual: 2, ai_estimate: 1 };

function bestMeasurements(rows: MeasurementRow[]) {
  const best = new Map<string, MeasurementRow>();
  for (const r of rows) {
    const cur = best.get(r.label);
    if (!cur || RANK[r.source] > RANK[cur.source]) best.set(r.label, r);
  }
  return best;
}

export function ConsultFlow(p: FlowProps) {
  const router = useRouter();
  const [step, setStep] = useState<FlowStep>(p.initialStep);
  const [brief, setBrief] = useState<Brief>(p.project.brief);
  const [budget, setBudget] = useState({ min: p.project.budgetMin?.toString() ?? "", max: p.project.budgetMax?.toString() ?? "" });
  const [briefDirty, setBriefDirty] = useState(false);
  const [briefState, setBriefState] = useState<State>(undefined);
  const [saving, startSave] = useTransition();
  const completed = p.appointment.status === "completed";
  const idx = STEP_KEYS.indexOf(step);
  const room = ROOM_LABEL[p.project.roomType] ?? "Room";

  // Keep the step in the URL so a reload, or returning from the 3D studio, lands in the same place.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", step);
    window.history.replaceState(null, "", url.toString());
    document.querySelector("main")?.scrollTo({ top: 0 });
    document.querySelector('[aria-current="step"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [step]);

  const editBrief = (patch: Partial<Brief>) => {
    setBrief((b) => ({ ...b, ...patch }));
    setBriefDirty(true);
  };

  const persistBrief = () =>
    new Promise<boolean>((resolve) =>
      startSave(async () => {
        const r = await p.actions.saveBrief(brief, budget.min, budget.max);
        setBriefState(r);
        if (r?.ok) setBriefDirty(false);
        resolve(Boolean(r?.ok));
      }),
    );

  const go = async (to: FlowStep) => {
    if (to === step) return;
    if (step === "wishes" && briefDirty && !(await persistBrief())) return;
    setStep(to);
  };

  const best = bestMeasurements(p.workspace.measurements);
  const existing = p.workspace.photos.filter((x) => x.kind === "existing");
  const inspiration = p.workspace.photos.filter((x) => x.kind === "inspiration");
  const suggestions = useMemo(() => conceptPrompts(brief, room.toLowerCase()), [brief, room]);

  const done: Record<FlowStep, boolean> = {
    customer: Boolean(p.lead?.phone || p.lead?.email),
    photos: existing.length > 0,
    measure: ["room_width", "room_depth"].every((k) => best.get(k)?.source === "verified"),
    wishes: !briefIsEmpty(p.project.brief) || (!briefIsEmpty(brief) && !briefDirty),
    concepts: p.workspace.redesigns.some((r) => r.status === "succeeded"),
    design: p.design.versions > 0,
    wrap: completed,
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-ink">
      {/* Top bar */}
      <header className="shrink-0 border-b border-line bg-ink/95 backdrop-blur">
        <div className="flex items-center justify-between gap-4 px-4 pt-3 sm:px-6">
          <Link href="/app/consult" className="shrink-0 rounded-full px-1 py-2 text-[14px] text-white/55 hover:text-white">
            ← Consultations
          </Link>
          <div className="min-w-0 text-right">
            <p className="truncate text-[15px] tracking-tight">{p.lead?.full_name || p.project.name}</p>
            <p className="truncate font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">
              {room} · {completed ? "Completed" : "In progress"}
            </p>
          </div>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto px-4 pb-3 pt-3 [scrollbar-width:none] sm:px-6" aria-label="Consultation steps">
          {STEPS.map((s, i) => (
            <button
              key={s.k}
              onClick={() => go(s.k)}
              aria-current={step === s.k ? "step" : undefined}
              className={`flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-[14px] transition-colors ${step === s.k ? "bg-white text-black" : "border border-line-strong text-white/70 hover:border-white/60"}`}
            >
              <span className={`flex h-5 w-5 items-center justify-center rounded-full font-mono text-[10px] ${step === s.k ? "bg-black text-white" : done[s.k] ? "bg-white text-black" : "border border-white/30 text-white/50"}`}>{done[s.k] && step !== s.k ? "✓" : i + 1}</span>
              {s.l}
            </button>
          ))}
        </nav>
      </header>

      {/* Body */}
      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className={`mx-auto px-4 py-8 sm:px-8 ${step === "concepts" ? "max-w-[1400px]" : "max-w-3xl"}`}>
          {step === "customer" && <CustomerStep lead={p.lead} action={p.actions.updateCustomer} />}
          {step === "photos" && <PhotosStep projectId={p.project.id} existing={existing} inspiration={inspiration} room={room} />}
          {step === "measure" && <MeasureStep best={best} save={p.actions.saveMeasurements} onSaved={() => router.refresh()} />}
          {step === "wishes" && <WishesStep brief={brief} edit={editBrief} budget={budget} setBudget={(b) => (setBudget(b), setBriefDirty(true))} state={briefState} />}
          {step === "concepts" && (
            <div>
              <StepHead n={5} title="Show them concepts" sub="AI concept images are for inspiration only. They are not construction plans and do not show exact products or prices." />
              {existing.length === 0 ? (
                <Notice tone="warn">Take at least one photo of the room first, then come back here.</Notice>
              ) : (
                <Workspace projectId={p.project.id} photos={p.workspace.photos} analyses={p.workspace.analyses} redesigns={p.workspace.redesigns} ai={p.ai} suggestions={suggestions} />
              )}
            </div>
          )}
          {step === "design" && <DesignStep projectId={p.project.id} appointmentId={p.appointment.id} roomType={p.project.roomType} design={p.design} measured={done.measure} />}
          {step === "wrap" && (
            <WrapStep
              completed={completed}
              outcome={p.appointment.outcome}
              projectId={p.project.id}
              checklist={[
                { k: "customer", l: "Contact details", detail: p.lead?.phone || p.lead?.email || "Missing phone and email" },
                { k: "photos", l: "Room photos", detail: `${existing.length} of the room${inspiration.length ? `, ${inspiration.length} inspiration` : ""}` },
                { k: "measure", l: "Verified measurements", detail: ["room_width", "room_depth", "ceiling_height"].filter((k) => best.get(k)?.source === "verified").length + " of 3 verified on site" },
                { k: "wishes", l: "Design brief", detail: briefSummary(brief) || "Not captured" },
                { k: "concepts", l: "AI concepts", detail: `${p.workspace.redesigns.filter((r) => r.status === "succeeded").length} generated` },
                { k: "design", l: "3D design", detail: p.design.versions ? `${p.design.versions} saved option${p.design.versions === 1 ? "" : "s"}${p.design.estimateCents != null ? ` · preliminary estimate ${usd(p.design.estimateCents / 100)}` : ""}` : "No saved options" },
              ].map((c) => ({ ...c, done: done[c.k as FlowStep] }))}
              budget={budget.min || budget.max ? `${budget.min ? usd(Number(budget.min)) : "?"} – ${budget.max ? usd(Number(budget.max)) : "?"}` : null}
              onJump={(k) => go(k)}
              complete={async (o) => {
                const r = await p.actions.complete(o);
                if (r?.ok) router.push(`/app/projects/${p.project.id}`);
                return r;
              }}
            />
          )}
        </div>
      </main>

      {/* Bottom bar */}
      <footer className="shrink-0 border-t border-line bg-ink/95 px-4 py-3 backdrop-blur sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
          <button onClick={() => idx > 0 && go(STEP_KEYS[idx - 1])} disabled={idx === 0 || saving} className="h-12 rounded-full px-5 text-[15px] text-white/70 hover:text-white disabled:opacity-30">
            ← Back
          </button>
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-white/40">
            {saving ? "Saving…" : `Step ${idx + 1} of ${STEPS.length}`}
          </span>
          {idx < STEPS.length - 1 ? (
            <button onClick={() => go(STEP_KEYS[idx + 1])} disabled={saving} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black disabled:opacity-50">
              {saving && <Spinner />}
              {STEPS[idx + 1].l} →
            </button>
          ) : (
            <span className="w-[120px]" />
          )}
        </div>
      </footer>
    </div>
  );
}

function StepHead({ n, title, sub }: { n: number; title: string; sub?: ReactNode }) {
  return (
    <div className="mb-8">
      <p className="eyebrow">Step {n}</p>
      <h1 className="display mt-3 text-[clamp(1.9rem,4vw,2.6rem)]">{title}</h1>
      {sub && <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-white/50">{sub}</p>}
    </div>
  );
}

/* ─── 1 · Customer ─────────────────────────────────────────────────────── */

function CustomerStep({ lead, action }: { lead: FlowProps["lead"]; action: FlowProps["actions"]["updateCustomer"] }) {
  const [state, formAction, pending] = useActionState<State, FormData>(action ?? (async () => ({ error: "No customer record." })), undefined);
  if (!lead || !action) {
    return (
      <div>
        <StepHead n={1} title="Customer" />
        <Notice tone="warn">This consultation has no customer record attached.</Notice>
      </div>
    );
  }
  return (
    <div>
      <StepHead n={1} title="Confirm their details" sub="Check the spelling and the best way to reach them. The project address follows the street address." />
      <form action={formAction} className="space-y-5">
        <CustomerFields fe={state?.fieldErrors ?? {}} initial={lead} />
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        <div className="flex items-center gap-4">
          <button disabled={pending} className="inline-flex h-12 items-center gap-2 rounded-full border border-line-strong px-6 text-[15px] hover:border-white disabled:opacity-50">
            {pending && <Spinner />} Save details
          </button>
          {state?.ok && <span className="text-[14px] text-white/55">Saved</span>}
        </div>
      </form>
    </div>
  );
}

/* ─── 2 · Photos ───────────────────────────────────────────────────────── */

function PhotosStep({ projectId, existing, inspiration, room }: { projectId: string; existing: WSPhoto[]; inspiration: WSPhoto[]; room: string }) {
  return (
    <div>
      <StepHead n={2} title={`Photograph the ${room.toLowerCase()}`} sub="Stand in the doorway, then each corner. Get the vanity, the tub or shower, the toilet wall and the ceiling. Good light helps the AI read the room." />
      <PhotoUploader projectId={projectId} kind="existing" />
      {existing.length > 0 && <Thumbs photos={existing} label={`${existing.length} photo${existing.length === 1 ? "" : "s"} of the room`} />}
      <div className="mt-12">
        <p className="eyebrow mb-3">Inspiration (optional)</p>
        <p className="mb-4 text-[14px] leading-relaxed text-white/50">Rooms they love, saved on their phone or from a magazine.</p>
        <PhotoUploader projectId={projectId} kind="inspiration" compact />
        {inspiration.length > 0 && <Thumbs photos={inspiration} label={`${inspiration.length} inspiration`} />}
      </div>
    </div>
  );
}

function Thumbs({ photos, label }: { photos: WSPhoto[]; label: string }) {
  return (
    <div className="mt-5">
      <p className="mb-2 text-[13px] text-white/45">{label}</p>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((ph) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={ph.id} src={ph.url} alt="" className="aspect-[4/3] w-full rounded-xl object-cover" />
        ))}
      </div>
    </div>
  );
}

/* ─── 3 · Measure ──────────────────────────────────────────────────────── */

function MeasureStep({ best, save, onSaved }: { best: Map<string, MeasurementRow>; save: FlowProps["actions"]["saveMeasurements"]; onSaved: () => void }) {
  const keys = Object.keys(MEASUREMENT_LABEL);
  const [v, setV] = useState<Record<string, { ft: string; in: string }>>(() => Object.fromEntries(keys.map((k) => [k, { ft: "", in: "" }])));
  const [state, setState] = useState<State>(undefined);
  const [pending, start] = useTransition();
  const filled = keys.filter((k) => v[k].ft !== "" || v[k].in !== "");

  return (
    <div>
      <StepHead n={3} title="Measure the room" sub="Tape-measure wall to wall at floor level. Values you enter here are saved as verified on site and replace any AI estimate in the 3D studio and the estimate." />
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const dims = Object.fromEntries(keys.map((k) => [k, filled.includes(k) ? { feet: Number(v[k].ft || 0), inches: Number(v[k].in || 0) } : null]));
            const r = await save(dims);
            setState(r);
            if (r?.ok) {
              setV(Object.fromEntries(keys.map((k) => [k, { ft: "", in: "" }])));
              onSaved();
            }
          });
        }}
      >
        {keys.map((k) => {
          const cur = best.get(k);
          return (
            <div key={k} className={`rounded-[20px] border p-5 ${state?.fieldErrors?.[k] ? "border-red-400/50" : "border-line"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-[17px] tracking-tight">{MEASUREMENT_LABEL[k]}</span>
                <span className={`font-mono text-[11px] uppercase tracking-[0.1em] ${!cur ? "text-white/35" : cur.source === "verified" ? "text-white" : cur.source === "ai_estimate" ? "text-amber-200/80" : "text-white/50"}`}>
                  {cur ? `${feetInches(Number(cur.value_m))} · ${SOURCE_LABEL[cur.source]}` : "Not measured"}
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="relative block">
                  <input inputMode="numeric" pattern="[0-9]*" value={v[k].ft} onChange={(e) => setV({ ...v, [k]: { ...v[k], ft: e.target.value.replace(/\D/g, "").slice(0, 2) } })} placeholder="0" className={`${touchInput} pr-14 text-[20px]`} aria-label={`${MEASUREMENT_LABEL[k]} feet`} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-white/40">feet</span>
                </label>
                <label className="relative block">
                  <input inputMode="decimal" value={v[k].in} onChange={(e) => setV({ ...v, [k]: { ...v[k], in: e.target.value.replace(/[^\d.]/g, "").slice(0, 5) } })} placeholder="0" className={`${touchInput} pr-16 text-[20px]`} aria-label={`${MEASUREMENT_LABEL[k]} inches`} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[14px] text-white/40">inches</span>
                </label>
              </div>
            </div>
          );
        })}
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        <div className="flex items-center gap-4">
          <button disabled={pending || filled.length === 0} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[15px] font-medium text-black disabled:opacity-40">
            {pending && <Spinner />} Save measurements
          </button>
          {state?.ok && <span className="text-[14px] text-white/55">Saved as verified</span>}
        </div>
      </form>
    </div>
  );
}

/* ─── 4 · Wishes ───────────────────────────────────────────────────────── */

function Chip({ on, children, onClick, disabled }: { on: boolean; children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on} className={`min-h-11 rounded-full px-4 py-2 text-[15px] transition-colors disabled:opacity-30 ${on ? "bg-white text-black" : "border border-line-strong text-white/80 hover:border-white/60"}`}>
      {children}
    </button>
  );
}

function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-6">
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] tracking-tight">{title}</h2>
        {hint && <span className="text-[13px] text-white/40">{hint}</span>}
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

function WishesStep({ brief, edit, budget, setBudget, state }: { brief: Brief; edit: (p: Partial<Brief>) => void; budget: { min: string; max: string }; setBudget: (b: { min: string; max: string }) => void; state: State }) {
  const toggle = <T extends string>(list: T[], k: T, max = 99) => (list.includes(k) ? list.filter((x) => x !== k) : list.length < max ? [...list, k] : list);
  const money = (s: string) => s.replace(/[^\d]/g, "").slice(0, 8);
  return (
    <div className="space-y-8">
      <StepHead n={4} title="What do they want?" sub="Tap through this together. It shapes the AI concepts now and the scope of the proposal later. Saved when you move on." />
      <Group title="Style" hint={`${brief.styles.length}/3`}>
        {STYLES.map((s) => (
          <Chip key={s.k} on={brief.styles.includes(s.k)} disabled={!brief.styles.includes(s.k) && brief.styles.length >= 3} onClick={() => edit({ styles: toggle(brief.styles, s.k, 3) })}>
            {s.l}
          </Chip>
        ))}
      </Group>
      <Group title="What should change">
        {CHANGES.map((c) => (
          <Chip key={c.k} on={brief.changes.includes(c.k)} onClick={() => edit({ changes: toggle(brief.changes, c.k) })}>
            {c.l}
          </Chip>
        ))}
      </Group>
      <Group title="Fixture finish">
        {FINISHES.map((f) => (
          <Chip key={f.k} on={brief.finish === f.k} onClick={() => edit({ finish: brief.finish === f.k ? undefined : f.k })}>
            {f.l}
          </Chip>
        ))}
      </Group>
      <Group title="Palette">
        {PALETTES.map((f) => (
          <Chip key={f.k} on={brief.palette === f.k} onClick={() => edit({ palette: brief.palette === f.k ? undefined : f.k })}>
            {f.l}
          </Chip>
        ))}
      </Group>
      <section className="border-t border-line pt-6">
        <TF label="Anything to keep as is?">
          <input value={brief.keep ?? ""} onChange={(e) => edit({ keep: e.target.value.slice(0, 500) || undefined })} placeholder="e.g. the window, the linen closet, the tub" className={touchInput} />
        </TF>
      </section>
      <section className="border-t border-line pt-6">
        <h2 className="mb-1 text-[18px] tracking-tight">Budget</h2>
        <p className="mb-4 text-[13px] text-white/45">What they&apos;re comfortable spending, all in. Leave blank if they&apos;d rather not say yet.</p>
        <div className="grid grid-cols-2 gap-3">
          <TF label="From" error={state?.fieldErrors?.budget}>
            <input inputMode="numeric" value={budget.min ? Number(budget.min).toLocaleString("en-US") : ""} onChange={(e) => setBudget({ ...budget, min: money(e.target.value) })} placeholder="$" className={touchInput} />
          </TF>
          <TF label="To">
            <input inputMode="numeric" value={budget.max ? Number(budget.max).toLocaleString("en-US") : ""} onChange={(e) => setBudget({ ...budget, max: money(e.target.value) })} placeholder="$" className={touchInput} />
          </TF>
        </div>
      </section>
      <Group title="When would they like to start?">
        {TIMELINES.map((t) => (
          <Chip key={t.k} on={brief.timeline === t.k} onClick={() => edit({ timeline: brief.timeline === t.k ? undefined : t.k })}>
            {t.l}
          </Chip>
        ))}
      </Group>
      <section className="border-t border-line pt-6">
        <TF label="Notes">
          <textarea value={brief.notes ?? ""} onChange={(e) => edit({ notes: e.target.value.slice(0, 4000) || undefined })} rows={4} placeholder="Who uses the room, pain points, must-haves…" className={`${touchInput} resize-y`} />
        </TF>
      </section>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
    </div>
  );
}

/* ─── 6 · 3D design ────────────────────────────────────────────────────── */

function DesignStep({ projectId, appointmentId, roomType, design, measured }: { projectId: string; appointmentId: string; roomType: string; design: FlowProps["design"]; measured: boolean }) {
  const href = `/app/projects/${projectId}/studio?return=${encodeURIComponent(`/app/consult/${appointmentId}?step=design`)}`;
  if (roomType !== "bathroom") {
    return (
      <div>
        <StepHead n={6} title="3D design" />
        <Notice>The 3D studio supports bathrooms today. {ROOM_LABEL[roomType]} layouts are next. Photos, the brief and AI concepts are all saved for this project.</Notice>
      </div>
    );
  }
  return (
    <div>
      <StepHead n={6} title="Design it in 3D" sub="Lay out the room together, swap fixtures and finishes, and save the options they like. Use Present for a clean full-screen view to turn the iPad toward them." />
      {!measured && <div className="mb-5"><Notice tone="warn">Width and length aren&apos;t verified yet. The studio will use AI estimates or typical sizes until you measure.</Notice></div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-[20px] border border-line p-5">
          <p className="eyebrow">Saved options</p>
          <p className="mt-3 text-[28px] tracking-tight">{design.versions}</p>
        </div>
        <div className="rounded-[20px] border border-line p-5">
          <p className="eyebrow">Preliminary estimate</p>
          <p className="mt-3 text-[28px] tracking-tight">{design.estimateCents != null ? usd(design.estimateCents / 100) : "—"}</p>
          <p className="mt-1 text-[12px] text-white/40">Not a quote. Final pricing follows site verification.</p>
        </div>
      </div>
      <Link href={href} className="mt-6 flex h-16 w-full items-center justify-center rounded-full bg-white text-[17px] font-medium text-black">
        {design.versions ? "Open 3D studio" : "Start the 3D design"} →
      </Link>
      <p className="mt-3 text-center text-[13px] text-white/40">The studio&apos;s back button returns here.</p>
    </div>
  );
}

/* ─── 7 · Wrap-up ──────────────────────────────────────────────────────── */

function WrapStep({
  completed,
  outcome,
  projectId,
  checklist,
  budget,
  onJump,
  complete,
}: {
  completed: boolean;
  outcome: string | null;
  projectId: string;
  checklist: { k: string; l: string; detail: string; done: boolean }[];
  budget: string | null;
  onJump: (k: FlowStep) => void;
  complete: (outcome: string) => Promise<State>;
}) {
  const [notes, setNotes] = useState(outcome ?? "");
  const [state, setState] = useState<State>(undefined);
  const [pending, start] = useTransition();
  return (
    <div>
      <StepHead n={7} title={completed ? "Consultation complete" : "Wrap up"} sub={completed ? "Everything captured today is saved on the project." : "Review what you captured, note next steps, and finish. The project moves to Designing so the proposal can be prepared."} />
      <ul className="divide-y divide-line overflow-hidden rounded-[22px] border border-line">
        {checklist.map((c) => (
          <li key={c.k}>
            <button onClick={() => onJump(c.k as FlowStep)} className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] ${c.done ? "bg-white text-black" : "border border-white/30 text-white/40"}`}>{c.done ? "✓" : ""}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px]">{c.l}</span>
                <span className="block truncate text-[13px] text-white/45">{c.detail}</span>
              </span>
              <span className="text-[13px] text-white/35">Edit</span>
            </button>
          </li>
        ))}
        {budget && (
          <li className="flex items-center gap-4 px-5 py-4">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[13px] text-black">$</span>
            <span className="text-[15px]">Budget {budget}</span>
          </li>
        )}
      </ul>

      {completed ? (
        <div className="mt-8 space-y-5">
          {outcome && (
            <div className="rounded-[20px] border border-line p-5">
              <p className="eyebrow mb-2">Notes</p>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-white/75">{outcome}</p>
            </div>
          )}
          <Link href={`/app/projects/${projectId}`} className="flex h-14 w-full items-center justify-center rounded-full bg-white text-[16px] font-medium text-black">
            Open the project →
          </Link>
        </div>
      ) : (
        <form
          className="mt-8 space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => setState(await complete(notes)));
          }}
        >
          <TF label="Next steps and notes (internal)">
            <textarea value={notes} onChange={(e) => setNotes(e.target.value.slice(0, 4000))} rows={5} placeholder="e.g. Wants proposal by Friday. Check subfloor near toilet. Spouse to approve tile." className={`${touchInput} resize-y`} />
          </TF>
          {state?.error && <Notice tone="error">{state.error}</Notice>}
          <button disabled={pending} className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-full bg-white text-[16px] font-medium text-black disabled:opacity-50">
            {pending && <Spinner />} Finish consultation
          </button>
        </form>
      )}
    </div>
  );
}
