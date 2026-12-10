import Link from "next/link";
import type { ContractorDashboardData } from "@/lib/dashboard/types";
import { ROOM_LABEL } from "@/lib/projects/types";
import { usd } from "@/lib/estimate/model";
import { Card, CardHeader, Empty, PageHeader, Pill, Stat, StatGrid, relTime } from "./ui";

const CRED_LABEL: Record<string, string> = { license: "License", insurance: "Insurance certificate", bond: "Bond", workers_comp: "Workers' comp", w9: "W-9", other: "Other document" };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const STATUS_COPY: Record<string, { t: string; d: string; tone: "default" | "ok" | "warn" }> = {
  pending: { t: "Verification in review", d: "Our team reviews your license and insurance before you can receive project invitations.", tone: "default" },
  verified: { t: "Verified", d: "You're eligible for bid requests from the Model Corp. team.", tone: "ok" },
  rejected: { t: "Not approved", d: "Your application wasn't approved. Contact support for details.", tone: "warn" },
  suspended: { t: "Suspended", d: "Your account is paused. Contact support to resolve it.", tone: "warn" },
};

export function ContractorDashboard({ data, now }: { data: ContractorDashboardData; now: number }) {
  const b = data.business;
  const status = b ? STATUS_COPY[b.status] ?? STATUS_COPY.pending : null;
  const soon = data.credentials.filter((c) => c.expires_on && new Date(c.expires_on).getTime() - now < 60 * 864e5);
  const submitted = data.quotes.filter((q) => q.status === "submitted").length;
  const accepted = data.quotes.filter((q) => q.status === "accepted");
  const today = new Date(now).toISOString().slice(0, 10);
  const activeJobs = data.jobs.filter((j) => j.status !== "completed");
  const overdue = data.tasks.filter((t) => t.due_on && t.due_on < today && t.status !== "completed");
  const todayTasks = data.tasks.filter((t) => t.status !== "completed" && t.due_on && t.due_on <= today).slice(0, 8);
  const pendingCO = data.changeOrders.filter((c) => ["submitted", "under_review"].includes(c.status) || c.customer_status === "pending");
  const pendingInv = data.invoices.filter((i) => i.status === "submitted");
  const jobName = (pid: string) => data.jobs.find((j) => j.projectId === pid)?.name ?? "Job";

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader eyebrow="Contractor overview" title={data.firstName ? `Welcome, ${data.firstName}.` : "Welcome."} sub={b ? b.name : undefined} />

      {!b ? (
        <div className="mt-12">
          <Empty title="Your company profile isn't set up yet" action={<Link href="/app/profile" className="inline-flex h-11 items-center rounded-full bg-white px-5 text-[14px] font-medium text-black">Set up your company</Link>}>
            If Model Corp. sent you an invitation link, open it to link this login to your company. Otherwise, apply with your company details, license and insurance.
          </Empty>
        </div>
      ) : (
        <>
          <div className="mt-10 flex flex-col gap-4 rounded-[22px] border border-line bg-ink-2 p-6 md:flex-row md:items-center md:justify-between md:p-7">
            <div>
              <div className="flex items-center gap-3">
                <Pill tone={status!.tone}>{b.status}</Pill>
                <p className="text-[17px] tracking-tight">{status!.t}</p>
              </div>
              <p className="mt-2 max-w-xl text-[13.5px] leading-relaxed text-white/45">{status!.d}</p>
            </div>
            {b.specialties.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {b.specialties.map((s) => (
                  <Pill key={s}>{ROOM_LABEL[s] ?? s}</Pill>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4">
            <StatGrid>
              <Stat label="Active jobs" value={activeJobs.length} note={`${data.jobs.length - activeJobs.length} completed`} href="/app/jobs" />
              <Stat label="Open tasks" value={data.tasks.filter((t) => t.status !== "completed").length} note={overdue.length ? `${overdue.length} overdue` : "none overdue"} />
              <Stat label="Pending approvals" value={pendingCO.length + pendingInv.length} note={`${plural(pendingCO.length, "change order")} · ${plural(pendingInv.length, "invoice")}`} />
              <Stat label="Invoices" value={usd(data.invoices.filter((i) => i.status === "paid").reduce((a, i) => a + i.amount_cents, 0) / 100)} note={`paid · ${usd(data.invoices.filter((i) => i.status === "approved").reduce((a, i) => a + i.amount_cents, 0) / 100)} approved, unpaid`} />
            </StatGrid>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader label="Today" right={<Link href="/app/jobs" className="hover:text-white">My jobs →</Link>} />
              {todayTasks.length === 0 && activeJobs.length === 0 ? (
                <Empty title="Nothing scheduled">Accepted jobs and assigned tasks show up here.</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {todayTasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div className="min-w-0">
                        <Link href={`/app/jobs/${t.projectId}?tab=tasks`} className="text-[14px] hover:underline">{t.title}</Link>
                        <p className="font-mono text-[11px] text-white/40">{jobName(t.projectId)} · {t.due_on && t.due_on < today ? "overdue" : "due today"}</p>
                      </div>
                      <Pill tone={t.due_on && t.due_on < today ? "warn" : "solid"}>{t.status.replace("_", " ")}</Pill>
                    </li>
                  ))}
                  {activeJobs.filter((j) => !j.todayReport).map((j) => (
                    <li key={j.projectId} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div className="min-w-0">
                        <Link href={`/app/jobs/${j.projectId}?tab=reports`} className="text-[14px] hover:underline">Daily report · {j.name}</Link>
                        <p className="font-mono text-[11px] text-white/40">not sent today</p>
                      </div>
                      <Pill>report</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="lg:col-span-5">
              <CardHeader label="Recent activity" right={<Link href="/app/notifications" className="hover:text-white">All →</Link>} />
              {data.activity.length === 0 ? (
                <Empty title="No activity yet" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.activity.map((n) => (
                    <li key={n.id} className="py-3 first:pt-0">
                      {n.href ? <Link href={n.href} className={`text-[14px] hover:underline ${n.read ? "text-white/60" : ""}`}>{n.title}</Link> : <p className="text-[14px]">{n.title}</p>}
                      <p className="font-mono text-[11px] text-white/40">{relTime(n.created_at, now)}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader label={`Bid requests · ${data.invitations.filter((i) => i.status === "invited").length} awaiting reply · ${submitted} quoted · ${accepted.length} won`} right={<Link href="/app/bids" className="hover:text-white">All →</Link>} />
              {data.invitations.length === 0 ? (
                <Empty title="No invitations yet">The Model Corp. team invites contractors to price designed projects. Requests show up here and under Bid requests.</Empty>
              ) : (
                <ul className="divide-y divide-line">
                  {data.invitations.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div>
                        <Link href={`/app/bids/${i.id}`} className="text-[14px] hover:underline">{i.projectName ?? "Project"}</Link>
                        <p className="font-mono text-[11px] text-white/40">{relTime(i.created_at, now)}</p>
                      </div>
                      <Pill tone={i.status === "invited" ? "solid" : "default"}>{i.status}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card className="lg:col-span-5">
              <CardHeader label={soon.length ? `Credentials · ${soon.length} expiring soon` : "Credentials"} />
              {data.credentials.length === 0 ? (
                <Empty title="No credentials on file" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.credentials.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div>
                        <p className="text-[14px]">{CRED_LABEL[c.kind] ?? c.kind}</p>
                        <p className="font-mono text-[11px] text-white/40">{c.expires_on ? `expires ${new Date(c.expires_on).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : "no expiry recorded"}</p>
                      </div>
                      <Pill tone={c.reviewed ? "ok" : "default"}>{c.reviewed ? "reviewed" : "in review"}</Pill>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
