import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { site, telHref } from "@/lib/site";
import { PrintButton } from "@/components/proposals/SignPanel";
import { AssessmentResponse } from "@/components/modernization/AssessmentResponse";
import { ASSESSMENT_AREAS, AREA_LABEL, PRIORITY_LABEL, RATING_LABEL, costRange } from "@/lib/modernization";
import { respondToAssessment } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your Home Intelligence Assessment", robots: { index: false, follow: false } };

interface Report {
  id: string;
  title: string;
  status: string;
  customer_name: string | null;
  property_address: string | null;
  home_age_years: number | null;
  square_feet: number | null;
  stories: number | null;
  goals: string | null;
  priorities: string | null;
  budget_note: string | null;
  findings: Record<string, { rating: number | null; notes: string | null }>;
  summary: string | null;
  sent_at: string | null;
  responded_at: string | null;
  customer_comment: string | null;
  recommendations: {
    id: string;
    area: string;
    title: string;
    detail: string | null;
    kind: "recommended" | "optional";
    priority: number;
    cost_low_cents: number | null;
    cost_high_cents: number | null;
    specialist: string | null;
    rebate_note: string | null;
    rebate_source_url: string | null;
    energy_note: string | null;
    customer_choice: "interested" | "not_now" | null;
  }[];
}

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : null);

export default async function AssessmentReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[a-f0-9]{48}$/.test(token)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.rpc("assessment_by_token", { p_token: token });
  if (!data) notFound();
  const r = data as Report;
  const recommended = r.recommendations.filter((x) => x.kind === "recommended");
  const optional = r.recommendations.filter((x) => x.kind === "optional");
  const facts = [r.property_address, r.home_age_years != null && `About ${r.home_age_years} years old`, r.square_feet && `${r.square_feet.toLocaleString()} sq ft`, r.stories && `${r.stories} ${r.stories === 1 ? "story" : "stories"}`].filter(Boolean);
  const rated = ASSESSMENT_AREAS.filter((a) => r.findings?.[a.k]);
  const open = r.status === "sent" || r.status === "responded";

  const Rec = ({ x }: { x: Report["recommendations"][number] }) => (
    <li className="break-inside-avoid border-t border-black/10 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[15.5px] font-medium">{x.title}</p>
        <p className="text-[14px] tabular-nums text-black/70">{costRange(x.cost_low_cents, x.cost_high_cents)}</p>
      </div>
      <p className="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.1em] text-black/45">
        {[AREA_LABEL[x.area], PRIORITY_LABEL[x.priority]].filter(Boolean).join(" · ")}
      </p>
      {x.detail && <p className="mt-2 text-[14px] leading-relaxed text-black/75">{x.detail}</p>}
      {x.specialist && <p className="mt-1.5 text-[13px] text-black/60">Requires: {x.specialist}</p>}
      {x.energy_note && <p className="mt-1.5 text-[13px] text-black/60">Energy: {x.energy_note}</p>}
      {x.rebate_note && x.rebate_source_url && (
        <p className="mt-1.5 text-[13px] text-black/60">
          Rebate: {x.rebate_note}{" "}
          <a href={x.rebate_source_url} target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Program details
          </a>
        </p>
      )}
    </li>
  );

  return (
    <main className="min-h-screen bg-ink px-4 py-8 sm:py-12 print:bg-white print:p-0">
      <div className="mx-auto mb-6 flex max-w-[860px] flex-wrap items-center justify-between gap-4 print:hidden">
        <Link href="/" className="text-[18px] font-semibold tracking-[-0.03em] text-white">
          {site.name}
        </Link>
        <PrintButton />
      </div>
      {r.status === "converted" && <p className="mx-auto mb-6 max-w-[860px] rounded-xl border border-white/20 px-5 py-4 text-[14px] text-white/85 print:hidden">Thank you. We&apos;ve prepared a proposal from the items you chose; we&apos;ll send it to you separately.</p>}
      <article className="mx-auto max-w-[860px] rounded-[18px] bg-white px-6 py-10 text-black shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] sm:px-12 sm:py-14 print:max-w-none print:rounded-none print:px-0 print:py-0 print:shadow-none">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b border-black/10 pb-8">
          <div>
            <p className="text-[22px] font-semibold tracking-[-0.03em]">{site.name}</p>
            <p className="mt-1 text-[12.5px] text-black/50">{site.tagline}</p>
          </div>
          <div className="text-right text-[12.5px] leading-relaxed text-black/60">
            {site.phone && <p>{site.phone}</p>}
            {site.email && <p>{site.email}</p>}
          </div>
        </header>

        <p className="mt-10 font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Home Intelligence Assessment{r.sent_at ? ` · ${date(r.sent_at)}` : ""}</p>
        <h1 className="mt-3 text-[clamp(1.8rem,4vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.035em]">{r.customer_name ? `Prepared for ${r.customer_name}` : r.title}</h1>
        {facts.length > 0 && <p className="mt-3 text-[14px] text-black/60">{facts.join(" · ")}</p>}

        {r.summary && <p className="mt-8 whitespace-pre-wrap text-[15.5px] leading-relaxed text-black/80">{r.summary}</p>}
        {(r.goals || r.priorities) && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2">
            {r.goals && (
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Your goals</h2>
                <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-black/75">{r.goals}</p>
              </div>
            )}
            {r.priorities && (
              <div>
                <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Your priorities</h2>
                <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-black/75">{r.priorities}</p>
              </div>
            )}
          </div>
        )}

        {rated.length > 0 && (
          <section className="mt-10">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">What we found</h2>
            <div className="mt-3 overflow-hidden rounded-xl border border-black/10">
              {rated.map((a) => {
                const f = r.findings[a.k];
                return (
                  <div key={a.k} className="break-inside-avoid border-b border-black/10 px-4 py-3 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className="text-[14px] font-medium">{a.l}</p>
                      {f.rating && <p className="text-[12.5px] text-black/55">{RATING_LABEL[f.rating]}</p>}
                    </div>
                    {f.notes && <p className="mt-1 whitespace-pre-wrap text-[13.5px] leading-relaxed text-black/70">{f.notes}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {recommended.length > 0 && (
          <section className="mt-10">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Recommended improvements</h2>
            <ul className="mt-2">
              {recommended.map((x) => (
                <Rec key={x.id} x={x} />
              ))}
            </ul>
          </section>
        )}
        {optional.length > 0 && (
          <section className="mt-10">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Optional upgrades</h2>
            <ul className="mt-2">
              {optional.map((x) => (
                <Rec key={x.id} x={x} />
              ))}
            </ul>
          </section>
        )}

        <section className="mt-10 border-t border-black/10 pt-6 text-[12.5px] leading-relaxed text-black/55">
          <p>
            Cost ranges are estimates for planning, not quotes. Final pricing is confirmed in a written proposal after scoping and site verification. Energy
            information is provided only where it can be reasonably supported; we don&apos;t guarantee savings, returns or resale value. Rebates are listed
            only when verified, and program terms are set by the program.
          </p>
          <p className="mt-2">Electrical, plumbing, HVAC and other regulated work is performed by appropriately licensed and insured professionals.</p>
        </section>
      </article>

      {r.recommendations.length > 0 && (
        <AssessmentResponse
          open={open}
          recs={r.recommendations.map((x) => ({ id: x.id, title: x.title, kind: x.kind, choice: x.customer_choice }))}
          responded={!!r.responded_at}
          comment={r.customer_comment}
          action={respondToAssessment.bind(null, token)}
        />
      )}
      {(site.phone || site.email) && (
        <p className="mx-auto mt-8 max-w-[860px] text-center text-[13px] text-white/50 print:hidden">
          Questions?{" "}
          {site.phone && (
            <a href={telHref(site.phone)} className="underline underline-offset-2">
              {site.phone}
            </a>
          )}
          {site.phone && site.email && " · "}
          {site.email && (
            <a href={`mailto:${site.email}`} className="underline underline-offset-2">
              {site.email}
            </a>
          )}
        </p>
      )}
    </main>
  );
}
