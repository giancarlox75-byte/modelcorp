import Link from "next/link";
import type { ActivityItem, CustomerDashboardData } from "@/lib/dashboard/types";
import { confirmedMeasurements } from "@/lib/dashboard/progress";
import { FocusProject, ProjectListRow } from "./ProjectBits";
import { Card, CardHeader, PageHeader, PrimaryLink, Stat, StatGrid, relTime } from "./ui";

const KIND_ICON: Record<ActivityItem["kind"], string> = {
  project: "M12 5v14M5 12h14",
  photo: "M4 7h3l2-2h6l2 2h3v12H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  analysis: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M21 21l-5-5",
  redesign: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  measurement: "M3 17 17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2",
  design: "M12 3 3 8l9 5 9-5zM3 8v8l9 5 9-5V8",
  estimate: "M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21z",
};

export function ActivityFeed({ items, now }: { items: ActivityItem[]; now: number }) {
  if (!items.length) return <p className="text-[13px] text-white/40">Activity on your projects shows up here.</p>;
  return (
    <ol className="relative">
      <span className="absolute bottom-3 left-[13px] top-3 w-px bg-line" />
      {items.map((a) => (
        <li key={a.id} className="relative flex gap-3.5 py-2.5">
          <span className={`relative z-10 grid h-[27px] w-[27px] shrink-0 place-items-center rounded-full border bg-ink-2 ${a.failed ? "border-amber-300/40 text-amber-200" : "border-line-strong text-white/70"}`}>
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
              <path d={KIND_ICON[a.kind]} />
            </svg>
          </span>
          <div className="min-w-0 pt-0.5">
            <p className="text-[13px] leading-snug text-white/85">{a.text}</p>
            <p className="mt-0.5 truncate text-[11.5px] text-white/35">
              <Link href={`/app/projects/${a.projectId}`} className="hover:text-white/70">
                {a.projectName}
              </Link>{" "}
              · {relTime(a.at, now)}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Onboarding() {
  const steps = [
    { n: "01", t: "Describe the room", d: "Room type, budget range and what you want to change. Takes a minute." },
    { n: "02", t: "Add photos", d: "3–6 photos from the corners and doorway. Add inspiration images if you have them." },
    { n: "03", t: "Analyze and redesign", d: "AI reads the room, then redesigns it while keeping walls, windows and plumbing in place." },
  ];
  return (
    <div className="mt-12 overflow-hidden rounded-[26px] border border-line bg-ink-2">
      <div className="grid lg:grid-cols-[1.1fr_1fr]">
        <div className="border-b border-line p-8 md:p-12 lg:border-b-0 lg:border-r">
          <p className="eyebrow">Get started</p>
          <p className="mt-5 max-w-md text-[30px] leading-[1.05] tracking-[-0.035em] md:text-[40px]">Start with the room you want to change.</p>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/50">
            Each project keeps your photos, AI analysis, redesigns, measurements, 3D design, estimate and proposal in one place.
          </p>
          <PrimaryLink href="/app/projects/new" className="mt-10">
            Create your first project
          </PrimaryLink>
        </div>
        <ol>
          {steps.map((s) => (
            <li key={s.n} className="flex gap-6 border-b border-line p-7 last:border-b-0 md:p-9">
              <span className="font-mono text-[11px] text-white/35">{s.n}</span>
              <div>
                <p className="text-[17px] tracking-tight">{s.t}</p>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-white/45">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function CustomerDashboard({ data, now }: { data: CustomerDashboardData; now: number }) {
  const { projects } = data;
  const open = projects.filter((p) => p.status !== "completed" && p.status !== "cancelled");
  const focus = open[0] ?? projects[0];
  const photos = projects.reduce((n, p) => n + p.photoCount + p.inspirationCount, 0);
  const redesigns = projects.reduce((n, p) => n + p.redesignCount, 0);
  const analyzed = projects.filter((p) => p.analysis === "succeeded").length;
  const confirmed = projects.reduce((n, p) => n + confirmedMeasurements(p), 0);

  const checklist = [
    { l: "Add your name", done: data.account.hasName, href: "/app/settings" },
    { l: "Add a phone number", done: data.account.hasPhone, href: "/app/settings" },
    { l: "Create a project", done: projects.length > 0, href: "/app/projects/new" },
    { l: "Upload room photos", done: projects.some((p) => p.photoCount > 0), href: focus ? `/app/projects/${focus.id}` : "/app/projects/new" },
    { l: "Run an AI analysis", done: analyzed > 0, href: focus ? `/app/projects/${focus.id}` : "/app/projects/new" },
  ];
  const checklistDone = checklist.filter((c) => c.done).length;

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader
        eyebrow="Overview"
        title={data.firstName ? `Welcome back, ${data.firstName}.` : "Welcome back."}
        sub={
          projects.length
            ? `${open.length} active project${open.length === 1 ? "" : "s"}${focus ? ` · last change ${relTime(focus.updated_at, now)}` : ""}`
            : undefined
        }
        action={
          projects.length ? (
            <PrimaryLink href="/app/projects/new" className="hidden md:inline-flex">
              New project
            </PrimaryLink>
          ) : undefined
        }
      />

      {(!data.ai.analysis || !data.ai.redesign) && (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-line px-5 py-4 text-[13px] leading-relaxed text-white/55">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
          <p>
            {!data.ai.analysis && !data.ai.redesign
              ? "AI analysis and redesign aren't switched on for this workspace yet."
              : !data.ai.analysis
                ? "AI room analysis isn't switched on for this workspace yet."
                : "AI photo redesign isn't switched on for this workspace yet."}{" "}
            Projects, photos and measurements all work in the meantime.
          </p>
        </div>
      )}

      <div className="mt-8 grid gap-3 md:grid-cols-2">
        <Link href="/app/request?inquiry=smartliving" className="group rounded-[20px] border border-line p-5 transition-colors hover:border-white/40">
          <p className="eyebrow">ModelCorp SmartLiving</p>
          <p className="mt-2 text-[15px] text-white/80">Lighting, climate, security, shades and water protection from one screen. Request a SmartLiving consultation →</p>
        </Link>
        <Link href="/app/home" className="group rounded-[20px] border border-line p-5 transition-colors hover:border-white/40">
          <p className="eyebrow">My home</p>
          <p className="mt-2 text-[15px] text-white/80">Your projects, installed equipment, warranties and manuals in one record →</p>
        </Link>
      </div>

      {!projects.length ? (
        <Onboarding />
      ) : (
        <>
          {data.attention.length > 0 && (
            <div className="mt-10 rounded-[20px] border border-white/40 bg-white/[0.04] p-6 md:p-7">
              <p className="eyebrow">Needs your decision</p>
              <ul className="mt-3 divide-y divide-line">
                {data.attention.map((a) => (
                  <li key={a.href + a.label}>
                    <Link href={a.href} className="flex items-center justify-between gap-4 py-3 text-[14.5px] hover:underline">
                      {a.label}
                      <span className="shrink-0 text-white/50">→</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-10">{focus && <FocusProject p={focus} now={now} />}</div>

          <div className="mt-4">
            <StatGrid>
              <Stat label="Projects" value={projects.length} note={`${open.length} active`} href="/app/projects" />
              <Stat label="Photos" value={photos} note="room and inspiration" />
              <Stat label="AI redesigns" value={redesigns} note={`${data.aiThisMonth.redesigns} this month`} />
              <Stat label="Dimensions confirmed" value={`${confirmed}/${projects.length * 3}`} note="width, length, ceiling" />
            </StatGrid>
          </div>

          <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
            <Card pad={false} className="lg:col-span-8">
              <div className="flex items-baseline justify-between px-6 pb-3 pt-6 md:px-7">
                <p className="eyebrow">Your projects</p>
                <Link href="/app/projects" className="font-mono text-[11px] text-white/45 hover:text-white">
                  View all →
                </Link>
              </div>
              <div className="divide-y divide-line border-t border-line">
                {projects.slice(0, 6).map((p) => (
                  <ProjectListRow key={p.id} p={p} now={now} />
                ))}
              </div>
            </Card>

            <div className="space-y-4 lg:col-span-4">
              {checklistDone < checklist.length && (
                <Card>
                  <CardHeader label="Setup" right={`${checklistDone} of ${checklist.length}`} />
                  <div className="mb-4 h-1 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-white" style={{ width: `${(checklistDone / checklist.length) * 100}%` }} />
                  </div>
                  <ul className="space-y-1">
                    {checklist.map((c) => (
                      <li key={c.l}>
                        <Link href={c.href} className={`flex items-center gap-3 rounded-lg py-1.5 text-[13.5px] ${c.done ? "text-white/35 line-through decoration-white/20" : "text-white/80 hover:text-white"}`}>
                          <span className={`h-4 w-4 shrink-0 rounded-full border ${c.done ? "border-white bg-white" : "border-white/30"}`} />
                          {c.l}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              {data.upcoming.length > 0 && (
                <Card>
                  <CardHeader label="Coming up" />
                  <ul className="space-y-3">
                    {data.upcoming.map((m, i) => (
                      <li key={i}>
                        <Link href={`/app/projects/${m.projectId}/progress`} className="text-[14px] hover:underline">
                          {m.title}
                        </Link>
                        <p className="font-mono text-[11px] text-white/40">
                          {m.projectName} · {m.status === "in_progress" ? "in progress" : m.status === "delayed" ? "delayed" : m.planned_on ? new Date(m.planned_on + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }) : "date to be set"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              {data.updates.length > 0 && (
                <Card>
                  <CardHeader label="Project updates" />
                  <ul className="space-y-3">
                    {data.updates.map((u, i) => (
                      <li key={i}>
                        <Link href={`/app/projects/${u.projectId}/progress?tab=updates`} className="text-[14px] hover:underline">
                          {u.title}
                        </Link>
                        <p className="font-mono text-[11px] text-white/40">
                          {u.projectName} · {relTime(u.created_at, now)}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
              <Card>
                <CardHeader label="Recent activity" />
                <ActivityFeed items={data.activity} now={now} />
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

