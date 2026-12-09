import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { site } from "@/lib/site";
import { AssessmentEditor, type Assessment } from "@/components/modernization/AssessmentEditor";
import type { AssessmentRec } from "@/lib/modernization";
import { convertToProposal, deleteRecommendation, saveDetails, saveRecommendation, sendAssessment, setArchived } from "../actions";

export const metadata = { title: "Assessment" };

export default async function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) redirect("/app");
  const { data: a } = await supabase.from("home_assessments").select("*, leads(id, full_name, phone, email), projects(id, name)").eq("id", id).maybeSingle();
  if (!a) notFound();
  const [{ data: recs }, { data: cats }] = await Promise.all([
    supabase.from("assessment_recommendations").select("*").eq("assessment_id", id).order("priority").order("sort").order("created_at"),
    supabase.from("service_categories").select("key, label").eq("active", true).order("sort"),
  ]);
  const who = (a.leads as { id: string; full_name: string } | null) ?? null;
  const proj = (a.projects as { id: string; name: string } | null) ?? null;
  return (
    <div className="mx-auto max-w-[1200px]">
      <Link href="/app/assessments" className="text-[13px] text-white/45 hover:text-white">
        ← Assessments
      </Link>
      <div className="mt-6">
        <p className="eyebrow">Home Intelligence Assessment</p>
        <h1 className="display mt-3 text-[clamp(2rem,4vw,3rem)]">{who?.full_name ?? proj?.name ?? a.title}</h1>
        <p className="mt-2 text-[14px] text-white/55">
          {who && (
            <Link href={`/app/leads/${who.id}`} className="hover:underline">
              Customer profile
            </Link>
          )}
          {who && proj && " · "}
          {proj && (
            <Link href={`/app/projects/${proj.id}`} className="hover:underline">
              {proj.name}
            </Link>
          )}
        </p>
      </div>
      <div className="mt-10">
        <AssessmentEditor
          a={a as unknown as Assessment}
          recs={(recs ?? []) as AssessmentRec[]}
          categories={(cats ?? []) as { key: string; label: string }[]}
          siteUrl={site.url}
          actions={{
            saveDetails: saveDetails.bind(null, id),
            saveRec: saveRecommendation.bind(null, id),
            deleteRec: deleteRecommendation.bind(null, id),
            send: sendAssessment.bind(null, id),
            archive: setArchived.bind(null, id),
            convert: convertToProposal.bind(null, id),
          }}
        />
      </div>
    </div>
  );
}
