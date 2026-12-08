import Link from "next/link";
import type { ContractorDashboardData } from "@/lib/dashboard/types";
import { ROOM_LABEL } from "@/lib/projects/types";
import { usd } from "@/lib/estimate/model";
import { Card, CardHeader, Empty, PageHeader, Pill, Stat, StatGrid, relTime } from "./ui";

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

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader eyebrow="Contractor overview" title={data.firstName ? `Welcome, ${data.firstName}.` : "Welcome."} sub={b ? b.name : undefined} />

      {!b ? (
        <div className="mt-12">
          <Empty title="Your business profile isn't set up yet">
            Model Corp. links your login to your company record. Once it&rsquo;s linked you&rsquo;ll see the projects you&rsquo;re assigned to here. Contact your Model Corp. project manager if you&rsquo;re expecting access.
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
              <Stat label="Invitations" value={data.invitations.filter((i) => i.status === "invited").length} note="awaiting your reply" />
              <Stat label="Quotes submitted" value={submitted} note="waiting on homeowners" />
              <Stat label="Quotes accepted" value={accepted.length} note={accepted.length ? usd(accepted.reduce((s, q) => s + (q.total_cents ?? 0), 0) / 100) : "—"} />
              <Stat label="Credentials" value={data.credentials.length} note={soon.length ? `${soon.length} expiring within 60 days` : "on file"} />
            </StatGrid>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader label="Bid requests" right={<Link href="/app/bids" className="hover:text-white">All →</Link>} />
              {data.invitations.length === 0 ? (
                <Empty title="No invitations yet">The Model Corp. team invites contractors to price designed projects. Requests show up here and under Bids and jobs.</Empty>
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
              <CardHeader label="Credentials" />
              {data.credentials.length === 0 ? (
                <Empty title="No credentials on file" />
              ) : (
                <ul className="divide-y divide-line">
                  {data.credentials.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-4 py-3 first:pt-0">
                      <div>
                        <p className="text-[14px] capitalize">{c.kind}</p>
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
