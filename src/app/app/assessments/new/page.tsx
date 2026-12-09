import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { createAssessment } from "../actions";

export const metadata = { title: "New assessment" };

/** Confirms who the assessment is for, then creates it (a page load never writes). */
export default async function NewAssessmentPage({ searchParams }: { searchParams: Promise<{ lead?: string; project?: string }> }) {
  const { lead, project } = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) redirect("/app");
  const uuid = /^[0-9a-f-]{36}$/i;
  const l = lead && uuid.test(lead) ? (await supabase.from("leads").select("id, full_name, city").eq("id", lead).maybeSingle()).data : null;
  const p = project && uuid.test(project) ? (await supabase.from("projects").select("id, name").eq("id", project).maybeSingle()).data : null;
  if (!l && !p) redirect("/app/assessments");
  return (
    <div className="mx-auto max-w-xl py-16">
      <p className="eyebrow">Home Intelligence Assessment</p>
      <h1 className="display mt-4 text-[2.4rem]">Start an assessment for {p?.name ?? l?.full_name}?</h1>
      <p className="mt-4 text-[15px] leading-relaxed text-white/60">You&apos;ll record findings for each area of the home, add prioritized recommendations with cost ranges, then send the customer a private report.</p>
      <form action={createAssessment} className="mt-8 flex gap-3">
        {p ? <input type="hidden" name="project_id" value={p.id} /> : <input type="hidden" name="lead_id" value={l!.id} />}
        <button className="inline-flex h-11 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black">Start assessment</button>
        <Link href={p ? `/app/projects/${p.id}` : `/app/leads/${l!.id}`} className="inline-flex h-11 items-center rounded-full border border-line-strong px-6 text-[14px]">
          Cancel
        </Link>
      </form>
    </div>
  );
}
