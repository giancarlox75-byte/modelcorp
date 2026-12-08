import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import { loadContractorMoney, loadJobsite } from "@/lib/jobsite/load";
import { Tabs } from "@/components/jobsite/kit";
import { TasksPanel } from "@/components/jobsite/TasksPanel";
import { ReportsPanel } from "@/components/jobsite/ReportsPanel";
import { ChangeOrdersPanel } from "@/components/jobsite/ChangeOrdersPanel";
import { InvoicesPanel, MoneySummary } from "@/components/jobsite/InvoicesPanel";

export const metadata = { title: "Jobsite" };

const TABS = ["tasks", "reports", "changes", "invoices"] as const;
type Tab = (typeof TABS)[number];

export default async function JobsitePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string; c?: string }> }) {
  const { id } = await params;
  const { tab: rawTab, c } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const role = profile?.role ?? "customer";
  if (role === "contractor") redirect(`/app/jobs/${id}`);
  if (!["owner", "admin", "consultant"].includes(role)) redirect(`/app/projects/${id}`);

  const { data: project } = await supabase.from("projects").select("id, name").eq("id", id).maybeSingle();
  if (!project) notFound();
  const tab: Tab = (TABS as readonly string[]).includes(rawTab ?? "") ? (rawTab as Tab) : "tasks";

  const [site, { data: assigns }, { data: fin }] = await Promise.all([
    loadJobsite(supabase, id),
    supabase.from("project_assignments").select("contractor_id, status, contractors(business_name)").eq("project_id", id).in("status", ["accepted", "active", "completed"]),
    supabase.from("project_financials").select("delivery_model, prime_contractor_id").eq("project_id", id).maybeSingle(),
  ]);
  const contractors = ((assigns ?? []) as unknown as { contractor_id: string; contractors: { business_name: string } | null }[]).map((a) => ({ id: a.contractor_id, name: a.contractors?.business_name ?? "Contractor" }));
  const names = Object.fromEntries(contractors.map((x) => [x.id, x.name]));
  const submitted = site.reports.filter((r) => r.status === "submitted");
  const authorIds = [...new Set(submitted.map((r) => r.author_id))];
  const { data: authorRows } = authorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", authorIds) : { data: [] };
  const authors = Object.fromEntries(((authorRows ?? []) as { id: string; full_name: string | null }[]).map((a) => [a.id, a.full_name ?? "Contractor"]));
  for (const r of submitted) if (r.contractor_id && names[r.contractor_id]) authors[r.author_id] = `${authors[r.author_id] ?? ""}${authors[r.author_id] ? " · " : ""}${names[r.contractor_id]}`;

  const canFinance = isFinanceRole(role);
  const moneyFor = tab === "invoices" ? (c && names[c] ? c : contractors[0]?.id) : undefined;
  const money = moneyFor ? await loadContractorMoney(supabase, id, moneyFor) : null;
  const partner = fin?.delivery_model === "partner_gc_prime" && !!fin?.prime_contractor_id;

  const review = site.tasks.filter((t) => ["completed", "awaiting_inspection", "blocked"].includes(t.status)).length;
  const openCO = site.orders.filter((o) => ["submitted", "under_review"].includes(o.status)).length;
  const openInv = site.invoices.filter((i) => i.status === "submitted").length;
  const unreviewed = submitted.filter((r) => !r.reviewed_at).length;

  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href={`/app/projects/${id}`} className="text-[13px] text-white/45 hover:text-white">
        ← {project.name}
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Jobsite</p>
        <h1 className="display mt-4 text-[clamp(2.2rem,4.6vw,3.4rem)]">{project.name}</h1>
        <p className="mt-3 max-w-2xl text-[15px] text-white/50">
          {contractors.length ? `On site: ${contractors.map((x) => x.name).join(", ")}.` : "No contractor on this job yet. Award a bid to assign one."}
        </p>
      </div>
      <div className="mt-8">
        <Tabs
          current={tab}
          hrefFor={(k) => `/app/projects/${id}/jobsite?tab=${k}`}
          tabs={[
            { k: "tasks", l: "Tasks", badge: review },
            { k: "reports", l: "Daily reports", badge: unreviewed },
            { k: "changes", l: "Change orders", badge: openCO },
            { k: "invoices", l: "Contractor invoices", badge: openInv },
          ]}
        />
      </div>
      {site.error && <p className="mt-6 text-[13px] text-red-300">Some jobsite data couldn&apos;t load. If this is a new install, run migration 0015.</p>}
      <div className="mt-6">
        {tab === "tasks" && <TasksPanel mode="staff" projectId={id} userId={user.id} tasks={site.tasks} urls={site.urls} contractors={contractors} />}
        {tab === "reports" && <ReportsPanel mode="staff" projectId={id} userId={user.id} reports={submitted} urls={site.urls} authors={authors} />}
        {tab === "changes" && <ChangeOrdersPanel mode="staff" projectId={id} userId={user.id} orders={site.orders} urls={site.urls} contractorNames={names} canFinance={canFinance} />}
        {tab === "invoices" && (
          <div className="space-y-6">
            {contractors.length > 1 && (
              <div className="flex flex-wrap gap-1.5 text-[13px]">
                {contractors.map((x) => (
                  <Link key={x.id} href={`/app/projects/${id}/jobsite?tab=invoices&c=${x.id}`} className={`rounded-full px-3.5 py-1.5 ${moneyFor === x.id ? "bg-white/[0.12] text-white" : "text-white/50 hover:text-white"}`}>
                    {x.name}
                  </Link>
                ))}
              </div>
            )}
            {money && canFinance && <MoneySummary m={money} />}
            <InvoicesPanel mode="staff" projectId={id} userId={user.id} invoices={site.invoices} urls={site.urls} contractorNames={names} canFinance={canFinance} partner={partner} />
          </div>
        )}
      </div>
    </div>
  );
}
