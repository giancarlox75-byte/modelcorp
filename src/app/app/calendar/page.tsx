import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/ui";
import { CalendarView } from "@/components/calendar/CalendarView";
import type { CalEvent, CalMilestone, CalOff } from "@/lib/calendar";

export const metadata = { title: "Calendar" };

const STAFF = ["owner", "admin", "consultant"];
const one = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? v[0] ?? null : v ?? null);

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const role = profile?.role ?? "customer";
  const staff = STAFF.includes(role);
  const contractor = role === "contractor";
  if (!staff && !contractor) redirect("/app");

  const view = sp.view === "week" || sp.view === "day" ? sp.view : "month";
  const anchor = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : new Date().toISOString().slice(0, 10);
  // A generous window around the anchor; the browser lays it out in its own timezone.
  const a = new Date(anchor + "T12:00:00Z").getTime();
  const from = new Date(a - 45 * 864e5).toISOString();
  const to = new Date(a + 45 * 864e5).toISOString();

  const [ev, ms, off, team, subs, projs, mine] = await Promise.all([
    supabase
      .from("appointments")
      .select("id, kind, title, status, starts_at, ends_at, all_day, location, notes, project_id, assigned_to, contractor_id, visible_to_customer, projects(name), leads(full_name)")
      .gte("starts_at", from)
      .lte("starts_at", to)
      .order("starts_at")
      .limit(1000),
    supabase.from("project_milestones").select("id, title, planned_on, status, project_id, projects(name)").gte("planned_on", from.slice(0, 10)).lte("planned_on", to.slice(0, 10)).limit(500),
    supabase.from("contractor_unavailability").select("id, contractor_id, starts_on, ends_on, note, contractors(business_name)").lte("starts_on", to.slice(0, 10)).gte("ends_on", from.slice(0, 10)).limit(500),
    staff ? supabase.from("profiles").select("id, full_name").in("role", STAFF).order("full_name") : Promise.resolve({ data: [] }),
    staff ? supabase.from("contractors").select("id, business_name, status").in("status", ["verified", "pending"]).order("business_name") : Promise.resolve({ data: [] }),
    staff ? supabase.from("projects").select("id, name, status").not("status", "in", "(cancelled,completed)").order("created_at", { ascending: false }).limit(300) : Promise.resolve({ data: [] }),
    contractor ? supabase.rpc("my_contractor_id") : Promise.resolve({ data: null }),
  ]);

  const events: CalEvent[] = ((ev.data ?? []) as Record<string, unknown>[]).map((r) => ({
    ...(r as unknown as CalEvent),
    project_name: one(r.projects as { name: string } | null)?.name ?? null,
    lead_name: one(r.leads as { full_name: string } | null)?.full_name ?? null,
  }));
  const milestones: CalMilestone[] = ((ms.data ?? []) as Record<string, unknown>[]).map((r) => ({ ...(r as unknown as CalMilestone), project_name: one(r.projects as { name: string } | null)?.name ?? null }));
  const daysOff: CalOff[] = ((off.data ?? []) as Record<string, unknown>[]).map((r) => ({ ...(r as unknown as CalOff), name: one(r.contractors as { business_name: string } | null)?.business_name ?? null }));

  return (
    <div className="mx-auto max-w-[1400px]">
      <PageHeader eyebrow={staff ? "Operations" : "Your schedule"} title="Calendar" sub={staff ? "Consultations, site visits, installs, inspections and walkthroughs. Scheduling checks for double-booked staff and contractors and for contractor days off." : "Visits and work you're scheduled for. Mark days you can't work so the team doesn't book you."} />
      {ev.error && <p className="mb-4 text-[13px] text-red-300">Could not load events: {ev.error.message}</p>}
      <CalendarView
        view={view}
        anchor={anchor}
        staff={staff}
        myContractorId={(mine.data as string | null) ?? null}
        events={events}
        milestones={milestones}
        daysOff={daysOff}
        team={(team.data ?? []) as { id: string; full_name: string | null }[]}
        contractors={(subs.data ?? []) as { id: string; business_name: string }[]}
        projects={(projs.data ?? []) as { id: string; name: string }[]}
      />
    </div>
  );
}
