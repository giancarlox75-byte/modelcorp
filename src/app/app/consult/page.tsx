import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/ui";
import { ConsultHub, type HubAppointment, type HubLead } from "@/components/consult/ConsultHub";
import { beginScheduled, cancelAppointment, scheduleConsultation, startConsultation } from "./actions";

export const metadata = { title: "Consultations" };

const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export default async function ConsultPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
        <p className="mt-4 text-[15px] text-white/50">In-home consultations are run by the Model Corp. team.</p>
      </div>
    );
  }
  const sp = await searchParams;
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const in30 = new Date(now.getTime() + 30 * 864e5).toISOString();
  const sel = "id, kind, status, starts_at, started_at, completed_at, location, notes, project_id, lead_id, leads(full_name, phone, city), projects(name, room_type)";

  const [active, upcoming, done, leads] = await Promise.all([
    supabase.from("appointments").select(sel).eq("kind", "consultation").eq("status", "in_progress").order("started_at", { ascending: false }).limit(10),
    supabase.from("appointments").select(sel).eq("kind", "consultation").eq("status", "scheduled").gte("starts_at", dayStart.toISOString()).lte("starts_at", in30).order("starts_at").limit(20),
    supabase.from("appointments").select(sel).eq("kind", "consultation").eq("status", "completed").order("completed_at", { ascending: false }).limit(8),
    supabase.from("leads").select("id, full_name, phone, city, status, created_at").neq("status", "lost").order("created_at", { ascending: false }).limit(200),
  ]);
  const err = [active, upcoming, done, leads].find((r) => r.error)?.error?.message;

  const map = (rows: unknown[] | null): HubAppointment[] =>
    ((rows ?? []) as Record<string, unknown>[]).map((a) => {
      const l = one(a.leads as { full_name: string; phone: string | null; city: string | null } | null);
      const p = one(a.projects as { name: string; room_type: string } | null);
      return {
        id: a.id as string,
        status: a.status as string,
        starts_at: a.starts_at as string,
        started_at: (a.started_at as string) ?? null,
        completed_at: (a.completed_at as string) ?? null,
        location: (a.location as string) ?? null,
        notes: (a.notes as string) ?? null,
        projectId: (a.project_id as string) ?? null,
        customer: l?.full_name ?? "Customer",
        phone: l?.phone ?? null,
        city: l?.city ?? null,
        projectName: p?.name ?? null,
        roomType: p?.room_type ?? null,
      };
    });

  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader eyebrow="In-home design" title="Consultations" sub="Photograph the room, measure, capture what they want, show concepts and design it in 3D, all at the customer's table." />
      {err && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load consultations: {err}. If this is a new install, run migration 0004.</p>}
      <div className="mt-10">
        <ConsultHub
          active={map(active.data)}
          upcoming={map(upcoming.data)}
          done={map(done.data)}
          leads={(leads.data ?? []) as HubLead[]}
          openNew={sp.new === "1"}
          actions={{ startConsultation, scheduleConsultation, beginScheduled, cancelAppointment }}
        />
      </div>
    </div>
  );
}
