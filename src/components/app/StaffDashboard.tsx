import Link from "next/link";
import type { StaffDashboardData } from "@/lib/dashboard/types";
import { STATUS_LABEL } from "@/lib/projects/types";
import { money, pct } from "@/lib/finance/types";
import { Card, CardHeader, Empty, PageHeader, Pill, PrimaryLink, Stat, StatGrid, relTime } from "./ui";

const LEAD_STAGES: { key: string; l: string }[] = [
  { key: "new", l: "New" },
  { key: "contacted", l: "Contacted" },
  { key: "consult_scheduled", l: "Consult booked" },
  { key: "consult_done", l: "Consult done" },
  { key: "proposal_sent", l: "Proposal sent" },
  { key: "won", l: "Won" },
];

const LEAD_LABEL: Record<string, string> = Object.fromEntries([...LEAD_STAGES.map((s) => [s.key, s.l]), ["lost", "Lost"]]);

const PROPOSAL_TONE: Record<string, "default" | "solid" | "warn" | "ok"> = { approved: "ok", declined: "warn", sent: "default", viewed: "default", draft: "default", revised: "default" };

function trend(cur: number, prev: number) {
  if (!prev) return cur ? "first this fortnight" : "none in the last 14 days";
  const d = Math.round(((cur - prev) / prev) * 100);
  return `${d >= 0 ? "+" : ""}${d}% vs prior 7 days`;
}

function dayLabel(iso: string, now: number) {
  const d = new Date(iso);
  const today = new Date(now);
  const diff = Math.floor((new Date(d.toDateString()).getTime() - new Date(today.toDateString()).getTime()) / 864e5);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function FinanceBlock({ f }: { f: NonNullable<StaffDashboardData["finance"]> }) {
  return (
    <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader label="Project revenue & profit" right={`${f.contracted} priced project${f.contracted === 1 ? "" : "s"}`} />
        {f.contracted === 0 ? (
          <Empty title="No contract prices yet">Set a contract price and record costs on a project's Financials page to see revenue and gross profit here.</Empty>
        ) : (
          <>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">Gross profit</p>
            <p className={`mt-2 text-[40px] leading-none tracking-[-0.035em] tabular-nums ${f.grossProfitCents < 0 ? "text-red-300" : ""}`}>{money(f.grossProfitCents)}</p>
            <p className="mt-2 text-[12.5px] text-white/45">{pct(f.margin)} margin on {money(f.revenueCents)} in revenue (fees on partner contracts)</p>
            <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-[13px]">
              {(
                [
                  ["Projected costs", f.projectedCostCents],
                  ["Received from customers", f.receivedCents],
                  ["Outstanding from customers", f.customerBalanceCents],
                  ["Paid to contractors", f.paidOutCents],
                  ["Owed on commitments", f.owedToVendorsCents],
                ] as const
              ).map(([l, v]) => (
                <div key={l}>
                  <dt className="text-white/45">{l}</dt>
                  <dd className="mt-0.5 tabular-nums">{money(v)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </Card>
      <Card pad={false} className="lg:col-span-7">
        <div className="px-6 pb-3 pt-6 md:px-7">
          <p className="eyebrow">Profit by project</p>
        </div>
        {f.projects.length === 0 ? (
          <div className="px-6 pb-6 md:px-7">
            <Empty title="No active priced projects" />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-[13px]">
              <thead>
                <tr className="border-y border-line font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">
                  <th className="px-6 py-2.5 font-normal md:px-7">Project</th>
                  <th className="py-2.5 text-right font-normal">Price</th>
                  <th className="py-2.5 text-right font-normal">Gross profit</th>
                  <th className="py-2.5 text-right font-normal">Margin</th>
                  <th className="px-6 py-2.5 text-right font-normal md:px-7">Balance due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {f.projects.map((p) => (
                  <tr key={p.id}>
                    <td className="px-6 py-3 md:px-7">
                      <Link href={`/app/projects/${p.id}/financials`} className="hover:underline">
                        {p.name}
                      </Link>
                      <span className="ml-2 font-mono text-[10px] uppercase text-white/35">{STATUS_LABEL[p.status] ?? p.status}</span>
                    </td>
                    <td className="py-3 text-right tabular-nums">{money(p.priceCents)}</td>
                    <td className={`py-3 text-right tabular-nums ${p.profitCents < 0 ? "text-red-300" : ""}`}>{money(p.profitCents)}</td>
                    <td className="py-3 text-right tabular-nums text-white/60">{pct(p.margin)}</td>
                    <td className="px-6 py-3 text-right tabular-nums text-white/60 md:px-7">{money(p.balanceCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export function StaffDashboard({ data, now }: { data: StaffDashboardData; now: number }) {
  const totalLeads = Object.values(data.leadsByStatus).reduce((a, b) => a + b, 0);
  const openLeads = totalLeads - (data.leadsByStatus.won ?? 0) - (data.leadsByStatus.lost ?? 0);
  const pipelineMax = Math.max(1, ...LEAD_STAGES.map((s) => data.leadsByStatus[s.key] ?? 0));
  const proposalsOut = data.proposals.filter((p) => p.status === "sent" || p.status === "viewed").length;
  const decided = (data.leadsByStatus.won ?? 0) + (data.leadsByStatus.lost ?? 0);
  const winRate = decided ? Math.round(((data.leadsByStatus.won ?? 0) / decided) * 100) : null;
  const activeProjects = Object.entries(data.projectsByStatus)
    .filter(([k]) => !["completed", "cancelled"].includes(k))
    .reduce((a, [, v]) => a + v, 0);
  const isOwner = data.role === "owner" || data.role === "admin";

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader
        eyebrow={isOwner ? "Business overview" : "Consultant overview"}
        title={data.firstName ? `Good to see you, ${data.firstName}.` : "Business overview"}
        sub={`${openLeads} open lead${openLeads === 1 ? "" : "s"} · ${data.upcoming.length} appointment${data.upcoming.length === 1 ? "" : "s"} in the next 14 days`}
        action={
          <PrimaryLink href="/app/consult?new=1" className="hidden md:inline-flex">
            Start consultation
          </PrimaryLink>
        }
      />

      <div className="mt-10">
        <StatGrid>
          <Stat label="New leads · 7 days" value={data.newLeads7d} note={trend(data.newLeads7d, data.newLeadsPrev7d)} />
          <Stat label="Proposals out" value={proposalsOut} note="sent or viewed, awaiting decision" />
          <Stat label="Signed this month" value={data.wonThisMonth} note={winRate === null ? "no decided leads yet" : `${winRate}% lead win rate`} />
          <Stat label="Active projects" value={activeProjects} note={`${data.projectsByStatus.in_progress ?? 0} in construction · ${data.projectsByStatus.completed ?? 0} completed`} href="/app/projects" />
        </StatGrid>
      </div>

      {data.finance && <FinanceBlock f={data.finance} />}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader label="Lead pipeline" right={`${totalLeads} total · ${data.leadsByStatus.lost ?? 0} lost`} />
          {totalLeads === 0 ? (
            <Empty title="No leads yet">Consultation requests from the website and leads your team adds land here.</Empty>
          ) : (
            <div className="space-y-3">
              {LEAD_STAGES.map((s) => {
                const n = data.leadsByStatus[s.key] ?? 0;
                return (
                  <div key={s.key} className="grid grid-cols-[120px_1fr_36px] items-center gap-4 md:grid-cols-[140px_1fr_40px]">
                    <span className="text-[13px] text-white/60">{s.l}</span>
                    <div className="h-7 overflow-hidden rounded-md bg-white/[0.04]">
                      <div className={`h-full rounded-md ${s.key === "won" ? "bg-white" : "bg-white/25"}`} style={{ width: `${(n / pipelineMax) * 100}%`, minWidth: n ? 6 : 0 }} />
                    </div>
                    <span className="text-right font-mono text-[13px] tabular-nums">{n}</span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader label="Upcoming appointments" right={<Link href="/app/consult" className="hover:text-white">All consultations →</Link>} />
          {data.upcoming.length === 0 ? (
            <Empty title="Nothing scheduled">In-home consultations, site verifications and installs appear here once booked.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {data.upcoming.map((a) => (
                <li key={a.id} className="flex gap-4 py-3 first:pt-0">
                  <div className="w-[76px] shrink-0">
                    <p className="text-[13px]">{dayLabel(a.starts_at, now)}</p>
                    <p className="font-mono text-[11px] text-white/45">{new Date(a.starts_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px]">{a.leadName ?? a.projectName ?? "Appointment"}</p>
                    <p className="truncate text-[12px] capitalize text-white/40">
                      {a.kind.replace(/_/g, " ")}
                      {a.location ? ` · ${a.location}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card pad={false} className="lg:col-span-7">
          <div className="px-6 pb-3 pt-6 md:px-7">
            <p className="eyebrow">Newest leads</p>
          </div>
          {data.recentLeads.length === 0 ? (
            <div className="px-6 pb-6 md:px-7">
              <Empty title="No leads yet" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="border-y border-line font-mono text-[10px] uppercase tracking-[0.12em] text-white/35">
                    <th className="px-6 py-2.5 font-normal md:px-7">Name</th>
                    <th className="py-2.5 font-normal">Location</th>
                    <th className="py-2.5 font-normal">Source</th>
                    <th className="py-2.5 font-normal">Status</th>
                    <th className="px-6 py-2.5 text-right font-normal md:px-7">Received</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recentLeads.map((l) => (
                    <tr key={l.id}>
                      <td className="px-6 py-3 md:px-7">{l.full_name}</td>
                      <td className="py-3 text-white/55">{[l.city, l.region].filter(Boolean).join(", ") || "—"}</td>
                      <td className="py-3 capitalize text-white/55">{l.source ?? "—"}</td>
                      <td className="py-3">
                        <Pill tone={l.status === "new" ? "solid" : l.status === "won" ? "ok" : l.status === "lost" ? "warn" : "default"}>{LEAD_LABEL[l.status] ?? l.status}</Pill>
                      </td>
                      <td className="px-6 py-3 text-right font-mono text-[11px] text-white/40 md:px-7">{relTime(l.created_at, now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <div className="space-y-4 lg:col-span-5">
          <Card>
            <CardHeader label="Proposals" right={<Link href="/app/proposals" className="hover:text-white">All →</Link>} />
            {data.proposals.length === 0 ? (
              <Empty title="No proposals yet">Proposals built from approved designs, with e-signature, show here.</Empty>
            ) : (
              <ul className="divide-y divide-line">
                {data.proposals.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                    <div className="min-w-0">
                      <Link href={`/app/projects/${p.projectId}/proposal`} className="block truncate text-[14px] hover:underline">{p.projectName ?? "Project"}</Link>
                      <p className="font-mono text-[11px] text-white/40">
                        Rev {p.revision} · {p.signed_at ? `signed ${relTime(p.signed_at, now)}` : p.sent_at ? `sent ${relTime(p.sent_at, now)}` : `created ${relTime(p.created_at, now)}`}
                      </p>
                    </div>
                    <Pill tone={PROPOSAL_TONE[p.status] ?? "default"}>{p.status}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <CardHeader label="Projects by stage" right={<Link href="/app/projects" className="hover:text-white">All →</Link>} />
            {Object.keys(data.projectsByStatus).length === 0 ? (
              <p className="text-[13px] text-white/40">No projects yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {Object.entries(data.projectsByStatus)
                  .sort((a, b) => b[1] - a[1])
                  .map(([k, v]) => (
                    <span key={k} className="inline-flex items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-[12.5px] text-white/70">
                      {STATUS_LABEL[k] ?? k}
                      <span className="font-mono text-[11px] text-white">{v}</span>
                    </span>
                  ))}
              </div>
            )}
            {isOwner && data.contractorsPending > 0 && (
              <p className="mt-5 border-t border-line pt-4 text-[13px] text-white/55">
                <Link href="/app/contractors" className="hover:text-white">
                  <span className="text-white">{data.contractorsPending}</span> contractor{data.contractorsPending === 1 ? "" : "s"} with license and insurance not yet reviewed →
                </Link>
              </p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
