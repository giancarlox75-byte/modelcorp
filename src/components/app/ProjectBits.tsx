import Link from "next/link";
import type { ProjectSummary } from "@/lib/dashboard/types";
import { STAGES, readiness, readinessPct, stageIndex, nextStep } from "@/lib/dashboard/progress";
import { ROOM_LABEL, STATUS_LABEL, budgetLabel, feetInches, MEASUREMENT_LABEL } from "@/lib/projects/types";
import { Pill, Ring, relTime } from "./ui";

export function Cover({ p, className = "" }: { p: ProjectSummary; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-ink-3 ${className}`}>
      {p.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.coverUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
      ) : (
        <div className="gridlines absolute inset-0 grid place-items-center">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/30">No photos</span>
        </div>
      )}
    </div>
  );
}

export function StageTrack({ status, compact = false }: { status: string; compact?: boolean }) {
  const idx = stageIndex(status);
  const cancelled = status === "cancelled";
  return (
    <div>
      <div className="flex items-center gap-1">
        {STAGES.map((s, i) => (
          <span key={s.key} className="h-1 flex-1 rounded-full" style={{ background: !cancelled && i <= idx ? "#fff" : "rgba(255,255,255,0.12)" }} />
        ))}
      </div>
      {!compact && (
        <div className="mt-2.5 flex justify-between font-mono text-[9.5px] uppercase tracking-[0.1em] text-white/35">
          <span className="text-white">{cancelled ? "Cancelled" : STAGES[idx].l}</span>
          <span>
            {idx + 1} / {STAGES.length}
          </span>
        </div>
      )}
    </div>
  );
}

function Check({ done, upcoming }: { done: boolean; upcoming?: boolean }) {
  if (done)
    return (
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white text-black">
        <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12 5 5 9-10" />
        </svg>
      </span>
    );
  return <span className={`h-5 w-5 shrink-0 rounded-full border ${upcoming ? "border-dashed border-white/15" : "border-white/25"}`} />;
}

/** The hero card for the project the user is most likely working on. */
export function FocusProject({ p, now }: { p: ProjectSummary; now: number }) {
  const steps = readiness(p);
  const ns = nextStep(p);
  const pct = readinessPct(p);
  const dims = ["room_width", "room_depth", "ceiling_height"].map((l) => p.measurements.find((m) => m.label === l));
  return (
    <div className="overflow-hidden rounded-[26px] border border-line bg-ink-2">
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Link href={`/app/projects/${p.id}`} className="group relative block min-h-[260px] lg:min-h-full">
          <div className="absolute inset-0 overflow-hidden">
            <Cover p={p} className="h-full w-full transition-transform duration-700 group-hover:scale-[1.02]" />
          </div>
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />
          <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 md:inset-x-7 md:bottom-7">
            <div className="flex flex-wrap gap-1.5">
              <Pill tone="solid">{ROOM_LABEL[p.room_type] ?? p.room_type}</Pill>
              {p.channel === "company_managed" && <Pill>In-home design</Pill>}
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/60">Updated {relTime(p.updated_at, now)}</span>
          </div>
        </Link>

        <div className="flex min-w-0 flex-col p-6 md:p-9">
          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <p className="eyebrow">Continue where you left off</p>
              <Link href={`/app/projects/${p.id}`} className="mt-3 block truncate text-[30px] leading-[1.05] tracking-[-0.035em] hover:underline md:text-[36px]">
                {p.name}
              </Link>
              <p className="mt-2 text-[13px] text-white/45">
                {budgetLabel(p.budget_min, p.budget_max)}
                {p.property_address ? ` · ${p.property_address}` : ""}
              </p>
            </div>
            <Ring pct={pct} size={64} />
          </div>

          <div className="mt-7">
            <StageTrack status={p.status} />
          </div>

          <div className="mt-7 grid gap-x-8 gap-y-3.5 sm:grid-cols-2">
            {steps.map((s) => (
              <div key={s.key} className="flex items-start gap-3">
                <Check done={s.done} upcoming={s.upcoming} />
                <div className="min-w-0">
                  <p className={`text-[13.5px] leading-tight ${s.upcoming && !s.done ? "text-white/40" : ""}`}>{s.label}</p>
                  <p className="mt-0.5 text-[12px] text-white/40">{s.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-7 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line">
            {dims.map((m, i) => (
              <div key={i} className="bg-ink-2 px-3.5 py-3">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/35">{MEASUREMENT_LABEL[["room_width", "room_depth", "ceiling_height"][i]]}</p>
                <p className={`mt-1 text-[15px] tabular-nums tracking-tight ${m ? "" : "text-white/25"}`}>{m ? feetInches(m.value_m) : "—"}</p>
                <p className="mt-0.5 font-mono text-[9.5px] text-white/35">{m ? { verified: "verified", manual: "entered", ai_estimate: "AI estimate" }[m.source] : "missing"}</p>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-8">
            <div className="flex flex-col gap-5 rounded-2xl bg-white/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/45">Next step</p>
                <p className="mt-1.5 text-[16px] tracking-tight">{ns.title}</p>
                <p className="mt-1 text-[13px] leading-relaxed text-white/45">{ns.detail}</p>
              </div>
              <Link href={`/app/projects/${p.id}`} className="inline-flex h-11 shrink-0 items-center justify-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
                {ns.cta} →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** One row in a project list. */
export function ProjectListRow({ p, now }: { p: ProjectSummary; now: number }) {
  const pct = readinessPct(p);
  return (
    <Link href={`/app/projects/${p.id}`} className="group grid grid-cols-[64px_minmax(0,1fr)_auto] items-center gap-4 px-4 py-3.5 transition-colors hover:bg-white/[0.03] md:grid-cols-[84px_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto] md:gap-6 md:px-5">
      <Cover p={p} className="aspect-[4/3] rounded-lg" />
      <div className="min-w-0">
        <p className="truncate text-[15px] tracking-tight group-hover:underline">{p.name}</p>
        <p className="mt-0.5 truncate text-[12.5px] text-white/40">
          {ROOM_LABEL[p.room_type] ?? p.room_type} · {budgetLabel(p.budget_min, p.budget_max)}
        </p>
      </div>
      <div className="hidden md:block">
        <StageTrack status={p.status} compact />
        <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.1em] text-white/45">{STATUS_LABEL[p.status] ?? p.status}</p>
      </div>
      <span className="hidden font-mono text-[11px] text-white/35 md:block">{relTime(p.updated_at, now)}</span>
      <Ring pct={pct} size={40} stroke={2.5} label={<span className="text-[9.5px]">{pct}</span>} />
    </Link>
  );
}
