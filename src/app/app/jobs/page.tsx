import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { ROOM_LABEL } from "@/lib/projects/types";
import { PageHeader, Pill } from "@/components/app/ui";

export const metadata = { title: "My jobs" };

interface Job {
  assignment_id: string;
  project_id: string;
  name: string;
  room_type: string;
  property_address: string | null;
  assignment_status: string;
  open_tasks: number;
  overdue_tasks: number;
  draft_reports: number;
  today_report: boolean;
}

export default async function JobsPage() {
  const { supabase, profile } = await getSessionProfile();
  if (profile?.role !== "contractor") redirect("/app/projects");
  const { data } = await supabase.rpc("my_jobs");
  const jobs = (data ?? []) as Job[];
  const active = jobs.filter((j) => j.assignment_status !== "completed");
  const done = jobs.filter((j) => j.assignment_status === "completed");

  const Card = ({ j }: { j: Job }) => (
    <Link href={`/app/jobs/${j.project_id}`} className="block rounded-2xl border border-white/10 p-5 transition hover:border-white/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[17px] font-medium tracking-[-0.01em]">{j.name}</p>
          <p className="mt-1 truncate text-[13px] text-white/50">{[ROOM_LABEL[j.room_type], j.property_address].filter(Boolean).join(" · ")}</p>
        </div>
        {Number(j.overdue_tasks) > 0 ? <Pill tone="warn">{j.overdue_tasks} overdue</Pill> : j.assignment_status === "completed" ? <Pill tone="ok">Done</Pill> : <Pill tone="solid">Active</Pill>}
      </div>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-white/55">
        <span>{Number(j.open_tasks)} open task{Number(j.open_tasks) === 1 ? "" : "s"}</span>
        {Number(j.draft_reports) > 0 && <span className="text-amber-200">{j.draft_reports} unsent report draft</span>}
        {j.assignment_status !== "completed" && <span>{j.today_report ? "Today's report sent" : "No report today"}</span>}
      </div>
    </Link>
  );

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader eyebrow="Jobs" title="My jobs." sub="Projects you're working on. Open one for tasks, daily reports, change orders and invoices." />
      {jobs.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-white/15 p-10 text-center">
          <p className="text-[15px]">No active jobs yet.</p>
          <p className="mt-2 text-[13.5px] text-white/50">
            Once you accept a bid request, the job appears here. See <Link href="/app/bids" className="underline">bid requests</Link>.
          </p>
        </div>
      ) : (
        <div className="mt-10 space-y-3">
          {active.map((j) => (
            <Card key={j.project_id} j={j} />
          ))}
          {done.length > 0 && <p className="eyebrow pt-6">Completed</p>}
          {done.map((j) => (
            <Card key={j.project_id} j={j} />
          ))}
        </div>
      )}
    </div>
  );
}
