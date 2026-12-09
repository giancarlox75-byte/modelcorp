import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { ROOM_LABEL } from "@/lib/projects/types";
import { threadHref } from "@/lib/messages";
import { lines } from "@/lib/proposals/types";
import { loadContractorMoney, loadJobsite, signPaths } from "@/lib/jobsite/load";
import { DOC_KIND_LABEL, fileName } from "@/lib/portal/types";
import { Tabs } from "@/components/jobsite/kit";
import { TasksPanel } from "@/components/jobsite/TasksPanel";
import { ReportsPanel } from "@/components/jobsite/ReportsPanel";
import { ChangeOrdersPanel } from "@/components/jobsite/ChangeOrdersPanel";
import { InvoicesPanel, MoneySummary } from "@/components/jobsite/InvoicesPanel";

export const metadata = { title: "Job" };

const TABS = ["tasks", "reports", "changes", "money", "info"] as const;
type Tab = (typeof TABS)[number];

export default async function JobPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const { tab: rawTab } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (profile?.role !== "contractor") redirect(`/app/projects/${id}/jobsite`);

  const { data: jobs } = await supabase.rpc("my_jobs");
  const job = ((jobs ?? []) as { assignment_id: string; project_id: string; name: string; room_type: string; property_address: string | null; scope: string | null; assignment_status: string }[]).find((j) => j.project_id === id);
  if (!job) notFound();
  const tab: Tab = (TABS as readonly string[]).includes(rawTab ?? "") ? (rawTab as Tab) : "tasks";
  const { data: cid } = await supabase.rpc("my_contractor_id");
  const [site, moneyData] = await Promise.all([loadJobsite(supabase, id), loadContractorMoney(supabase, id)]);
  const { data: docRows } = tab === "info" ? await supabase.from("documents").select("id, kind, title, storage_path, created_at").eq("project_id", id).order("created_at", { ascending: false }) : { data: [] };
  const docs = (docRows ?? []) as { id: string; kind: string; title: string | null; storage_path: string; created_at: string }[];
  const docUrls = docs.length ? await signPaths(supabase, docs.map((d) => d.storage_path)) : {};
  const openTasks = site.tasks.filter((t) => !["completed", "approved"].includes(t.status)).length;

  return (
    <div className="mx-auto max-w-[900px]">
      <Link href="/app/jobs" className="text-[13px] text-white/45 hover:text-white">
        ← My jobs
      </Link>
      <div className="mt-5">
        <p className="eyebrow">{ROOM_LABEL[job.room_type] ?? "Job"}</p>
        <h1 className="display mt-3 text-[clamp(2rem,6vw,3.2rem)]">{job.name}</h1>
        {job.property_address && (
          <a href={`https://maps.google.com/?q=${encodeURIComponent(job.property_address)}`} target="_blank" rel="noreferrer" className="mt-2 inline-block text-[14px] text-white/60 underline-offset-4 hover:underline">
            {job.property_address} ↗
          </a>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={threadHref(id, cid as string)} className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-[13.5px] hover:border-white/60">
            Message Model Corp.
          </Link>
          <Link href={`/app/bids/${job.assignment_id}`} className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-[13.5px] hover:border-white/60">
            Scope, plan and measurements
          </Link>
          <Link href={`/app/projects/${id}/equipment`} className="inline-flex h-10 items-center rounded-full border border-white/20 px-4 text-[13.5px] hover:border-white/60">
            Equipment & install instructions
          </Link>
        </div>
      </div>

      <div className="mt-8">
        <Tabs
          current={tab}
          base={`/app/jobs/${id}?tab=`}
          tabs={[
            { k: "tasks", l: "Tasks", badge: openTasks },
            { k: "reports", l: "Daily reports" },
            { k: "changes", l: "Change orders" },
            { k: "money", l: "Invoices" },
            { k: "info", l: "Scope" },
          ]}
        />
      </div>
      {site.error && <p className="mt-6 text-[13px] text-red-300">Some job data couldn&apos;t load. If this is a new install, run migration 0015.</p>}

      <div className="mt-6">
        {tab === "tasks" && <TasksPanel mode="contractor" projectId={id} userId={user.id} tasks={site.tasks} urls={site.urls} />}
        {tab === "reports" && <ReportsPanel mode="contractor" projectId={id} userId={user.id} reports={site.reports} urls={site.urls} />}
        {tab === "changes" && <ChangeOrdersPanel mode="contractor" projectId={id} userId={user.id} orders={site.orders} urls={site.urls} />}
        {tab === "money" && (
          <div className="space-y-6">
            <MoneySummary m={moneyData} />
            <InvoicesPanel mode="contractor" projectId={id} userId={user.id} invoices={site.invoices} urls={site.urls} />
          </div>
        )}
        {tab === "info" && (
          <div className="rounded-2xl border border-white/10 p-5">
            <p className="eyebrow">Your scope</p>
            {job.scope ? (
              <ul className="mt-3 space-y-1.5 text-[14.5px] leading-relaxed text-white/80">
                {lines(job.scope).map((l, i) => (
                  <li key={i}>• {l}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[14px] text-white/50">No written scope on file. Ask Model Corp. in messages.</p>
            )}
            <Link href={`/app/bids/${job.assignment_id}`} className="mt-5 inline-block text-[13.5px] underline underline-offset-4">
              Floor plan, fixtures and measurements →
            </Link>
            {docs.length > 0 && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <p className="eyebrow">Documents</p>
                <ul className="mt-3 space-y-2">
                  {docs.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 text-[14px]">
                      <span className="min-w-0 truncate">
                        {d.title || fileName(d.storage_path)} <span className="text-white/40">· {DOC_KIND_LABEL[d.kind] ?? d.kind}</span>
                      </span>
                      {docUrls[d.storage_path] && (
                        <a href={docUrls[d.storage_path]} target="_blank" rel="noreferrer" className="shrink-0 text-white/70 underline-offset-4 hover:underline">
                          Download
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
