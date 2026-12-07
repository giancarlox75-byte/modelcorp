import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { integrations } from "@/lib/config";
import { loadWorkspace } from "@/lib/projects/workspace";
import { readBrief } from "@/lib/consult/brief";
import { ConsultFlow, STEP_KEYS, type FlowStep } from "@/components/consult/ConsultFlow";
import { completeConsultation, saveBrief, saveSiteMeasurements, updateCustomer } from "../actions";

export const metadata = { title: "Consultation" };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export default async function ConsultationPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const { id } = await params;
  const { step } = await searchParams;
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) redirect("/app");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: appt } = await supabase
    .from("appointments")
    .select("id, status, starts_at, started_at, completed_at, outcome, project_id, lead_id, leads(id, full_name, email, phone, address_line1, city, region, postal_code)")
    .eq("id", id)
    .maybeSingle();
  if (!appt) notFound();
  // A booked visit that hasn't started has no project yet: start it from the hub.
  if (!appt.project_id) redirect("/app/consult");

  const { data: project } = await supabase.from("projects").select("id, name, room_type, status, budget_min, budget_max, brief").eq("id", appt.project_id).maybeSingle();
  if (!project) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.2rem]">Project not found.</h1>
        <Link href="/app/consult" className="mt-8 inline-flex h-12 items-center rounded-full bg-white px-6 text-[14px] font-medium text-black">Back to consultations</Link>
      </div>
    );
  }

  const [ws, { count: versionCount }, { data: estimateRows }] = await Promise.all([
    loadWorkspace(supabase, project.id),
    supabase.from("design_versions").select("id", { count: "exact", head: true }).eq("project_id", project.id),
    supabase.from("estimates").select("total_cents, created_at").eq("project_id", project.id).order("created_at", { ascending: false }).limit(1),
  ]);

  const lead = one(appt.leads as unknown as Record<string, string | null> | Record<string, string | null>[] | null);
  const initialStep: FlowStep = appt.status === "completed" ? "wrap" : STEP_KEYS.includes(step as FlowStep) ? (step as FlowStep) : "customer";

  return (
    <ConsultFlow
      appointment={{ id: appt.id, status: appt.status, startedAt: appt.started_at, outcome: appt.outcome }}
      lead={lead ? { id: lead.id as string, full_name: lead.full_name ?? "", email: lead.email, phone: lead.phone, address_line1: lead.address_line1, city: lead.city, region: lead.region, postal_code: lead.postal_code } : null}
      project={{ id: project.id, name: project.name, roomType: project.room_type, budgetMin: project.budget_min, budgetMax: project.budget_max, brief: readBrief(project.brief) }}
      workspace={ws}
      design={{ versions: versionCount ?? 0, estimateCents: estimateRows?.[0] ? Number(estimateRows[0].total_cents) : null }}
      ai={{ analysis: integrations.anthropic(), redesign: integrations.imageProvider() }}
      initialStep={initialStep}
      actions={{
        updateCustomer: lead ? updateCustomer.bind(null, lead.id as string) : null,
        saveBrief: saveBrief.bind(null, project.id),
        saveMeasurements: saveSiteMeasurements.bind(null, project.id),
        complete: completeConsultation.bind(null, appt.id),
      }}
    />
  );
}
