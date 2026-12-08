import Link from "next/link";
import type { StaffDashboardData } from "@/lib/dashboard/types";
import { STATUS_LABEL } from "@/lib/projects/types";
import { money, pct } from "@/lib/finance/types";
import { LEAD_PIPELINE, LEAD_STATUS_LABEL } from "@/lib/leads/status";
import { ATTENTION_LABEL, type AttentionItem } from "@/lib/dashboard/attention";
import { Card, CardHeader, Empty, PageHeader, Pill, PrimaryLink, Stat, StatGrid, relTime } from "./ui";

const LEAD_STAGES: { key: string; l: string }[] = LEAD_PIPELINE.map((k) => ({ key: k, l: LEAD_STATUS_LABEL[k] }));

const LEAD_LABEL = LEAD_STATUS_LABEL;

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

function Attention({ items }: { items: AttentionItem[] }) {
  const groups = (Object.keys(ATTENTION_LABEL) as AttentionItem["group"][]).map((g) => ({ g, list: items.filter((i) => i.group === g) })).filter((x) => x.list.length);
  return (
    <Card className="mt-4">
      <CardHeader label="Attention required" right={items.length ? `${items.length} item${items.length === 1 ? "" : "s"}` : undefined} />
      {groups.length === 0 ? (
        <p className="text-[13.5px] text-white/45">Nothing needs attention right now: no delayed projects, overdue tasks, waiting customers, pending change orders or unreviewed invoices.</p>
      ) : (
        <div className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3">
          {groups.map(({ g, list }) => (
            <div key={g}>
              <p className="flex items-center justify-between font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/45">
                {ATTENTION_LABEL[g]}
                <span className="rounded-full bg-white px-1.5 text-[10px] text-black">{list.length}</span>
              </p>
              <ul className="mt-2 divide-y divide-line">
                {list.slice(0, 5).map((i, k) => (
                  <li key={k}>
                    <Link href={i.href} className="block py-2 hover:text-white">
                      <p className="truncate text-[13.5px]">{i.title}</p>
                      {i.detail && <p className="truncate text-[12px] text-white/45">{i.detail}</p>}
                    </Link>
                  </li>
                ))}
              </ul>
              {list.length > 5 && <p className="mt-1 text-[12px] text-white/35">+{list.length - 5} more</p>}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function RevenueChart({ months }: { months: { m: string; contracted: number; received: number; paid: number }[] }) {
  const max = Math.max(1, ...months.flatMap((m) => [m.contracted, m.received, m.paid]));
  const w = 100 / months.length;
  const series = [
    { k: "contracted" as const, l: "Contracted", fill: "white" },
    { k: "received" as const, l: "Received", fill: "rgba(255,255,255,0.45)" },
    { k: "paid" as const, l: "Paid out", fill: "rgba(255,255,255,0.18)" },
  ];
  const empty = months.every((m) => !m.contracted && !m.received && !m.paid);
  return (
    <Card className="lg:col-span-7">
      <CardHeader label="Revenue · last 6 months" right={<Link href="/app/reports" className="hover:text-white">Reports →</Link>} />
      <div className="flex flex-wrap gap-4 text-[12px] text-white/50">
        {series.map((s) => (
          <span key={s.k} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.fill }} /> {s.l}
          </span>
        ))}
      </div>
      {empty ? (
        <p className="mt-6 text-[13px] text-white/40">No signed contracts or ledger entries in the last six months yet.</p>
      ) : (
        <>
          <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="mt-3 h-40 w-full" role="img" aria-label="Revenue by month">
            {months.map((m, i) =>
              series.map((s, j) => {
                const h = (Math.max(m[s.k], 0) / max) * 38;
                return (
                  <rect key={`${i}-${j}`} x={i * w + w * (0.12 + j * 0.26)} y={39 - h} width={w * 0.22} height={h} fill={s.fill}>
                    <title>{`${m.m} ${s.l.toLowerCase()}: ${money(m[s.k])}`}</title>
                  </rect>
                );
              }),
            )}
            <line x1="0" x2="100" y1="39" y2="39" stroke="rgba(255,255,255,0.2)" strokeWidth="0.2" />
          </svg>
          <div className="mt-1 flex">
            {months.map((m) => (
              <span key={m.m} className="flex-1 text-center font-mono text-[10px] text-white/35">
                {new Date(m.m + "-15T12:00:00Z").toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}
              </span>
            ))}
          </div>
        </>
      )}
    </Card>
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

      <div className="mt-4">
        <StatGrid>
          <Stat label="Active projects" value={data.ops.counts.active} note={`${data.ops.counts.upcoming} contracted or scheduled to start`} href="/app/projects" />
          <Stat label="Completed projects" value={data.ops.counts.completed} />
          <Stat label="Customers" value={data.ops.counts.customers} note="with a portal login" href="/app/leads" />
          <Stat label="Approved contractors" value={data.ops.counts.contractors} note={data.contractorsPending ? `${data.contractorsPending} awaiting review` : undefined} href="/app/contractors" />
        </StatGrid>
      </div>

      {data.ops.money && (
        <div className="mt-4">
          <StatGrid>
            <Stat label="Customer payments outstanding" value={money(data.ops.money.customerOutstandingCents)} note={data.ops.money.customerOverdueCents ? `${money(data.ops.money.customerOverdueCents)} past due` : "scheduled in the ledger"} />
            <Stat label="Contractor payments pending" value={money(data.ops.money.contractorPendingCents)} note="invoices submitted or approved, not paid" />
            <Stat label="Expenses · 6 months" value={money(data.ops.money.expensesCents)} note="completed payouts and expenses" />
            <Stat label="Estimated profit" value={data.finance ? money(data.finance.grossProfitCents) : "—"} note={data.finance?.margin != null ? `${(data.finance.margin * 100).toFixed(1)}% projected margin` : "revenue − projected cost"} href="/app/reports?r=profit" />
          </StatGrid>
        </div>
      )}

      <Attention items={data.ops.attention} />

      {(data.ops.money || data.ops.activity.length > 0) && (
        <div className="mt-4 grid items-start gap-4 lg:grid-cols-12">
          {data.ops.money && <RevenueChart months={data.ops.money.months} />}
          <Card className={data.ops.money ? "lg:col-span-5" : "lg:col-span-12"}>
            <CardHeader label="Recent activity" right={<Link href="/app/notifications" className="hover:text-white">All →</Link>} />
            {data.ops.activity.length === 0 ? (
              <p className="text-[13px] text-white/40">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {data.ops.activity.map((a, i) => (
                  <li key={i} className="py-2">
                    {a.href ? (
                      <Link href={a.href} className="text-[13.5px] hover:underline">
                        {a.title}
                      </Link>
                    ) : (
                      <p className="text-[13.5px]">{a.title}</p>
                    )}
                    <p className="truncate text-[12px] text-white/40">
                      {relTime(a.at, now)}
                      {a.body ? ` · ${a.body}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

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
