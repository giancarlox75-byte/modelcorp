import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Empty, PageHeader, Pill, relTime } from "@/components/app/ui";
import { ASSESSMENT_STATUS } from "@/lib/modernization";

export const metadata = { title: "Assessments" };

export default async function AssessmentsPage() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) redirect("/app");
  const { data, error } = await supabase
    .from("home_assessments")
    .select("id, title, status, property_address, updated_at, sent_at, responded_at, lead_id, project_id, leads(full_name), projects(name), assessment_recommendations(id, customer_choice)")
    .order("updated_at", { ascending: false })
    .limit(300);
  const rows = (data ?? []) as unknown as {
    id: string;
    title: string;
    status: string;
    property_address: string | null;
    updated_at: string;
    leads: { full_name: string } | null;
    projects: { name: string } | null;
    assessment_recommendations: { id: string; customer_choice: string | null }[];
  }[];
  return (
    <div className="mx-auto max-w-[1200px]">
      <PageHeader
        eyebrow="Home Intelligence Assessment"
        title="Assessments"
        sub="Whole-home reviews with prioritized recommendations, cost ranges and specialist requirements. Send the report by private link, see what the customer is interested in, and turn it into a proposal. Start one from a lead or a project."
        action={
          <Link href="/app/leads" className="inline-flex h-10 items-center rounded-full border border-white/20 px-5 text-[13.5px] hover:border-white/60">
            Start from a lead →
          </Link>
        }
      />
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load assessments: {error.message}. Run migration 0020.</p>}
      <div className="mt-10">
        {rows.length === 0 ? (
          <Empty title="No assessments yet.">Open a lead or a project and choose “Start an assessment”.</Empty>
        ) : (
          <ul className="divide-y divide-line rounded-[22px] border border-line">
            {rows.map((a) => {
              const st = ASSESSMENT_STATUS[a.status] ?? { l: a.status, tone: "muted" };
              const interested = a.assessment_recommendations.filter((r) => r.customer_choice === "interested").length;
              return (
                <li key={a.id}>
                  <Link href={`/app/assessments/${a.id}`} className="grid grid-cols-12 items-center gap-3 px-5 py-4 transition-colors hover:bg-white/[0.03]">
                    <span className="col-span-12 min-w-0 sm:col-span-5">
                      <span className="block truncate text-[15px]">{a.leads?.full_name ?? a.projects?.name ?? a.title}</span>
                      <span className="block truncate text-[12.5px] text-white/45">{a.property_address ?? a.title}</span>
                    </span>
                    <span className="col-span-6 text-[13px] text-white/60 sm:col-span-3">
                      {a.assessment_recommendations.length} recommendation{a.assessment_recommendations.length === 1 ? "" : "s"}
                      {interested ? ` · ${interested} interested` : ""}
                    </span>
                    <span className="col-span-3 text-[12.5px] text-white/40 sm:col-span-2">{relTime(a.updated_at)}</span>
                    <span className="col-span-3 text-right sm:col-span-2">
                      <Pill tone={st.tone === "good" ? "ok" : st.tone === "live" ? "solid" : "default"}>{st.l}</Pill>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
