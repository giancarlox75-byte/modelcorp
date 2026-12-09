import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/ui";
import { LeadsView, type LeadRow } from "@/components/leads/LeadsView";
import { scheduleLeadConsultation, updateLead } from "./actions";
import { startConsultation } from "../consult/actions";
import { NewCustomer } from "@/components/leads/CustomerProfile";

export const metadata = { title: "Leads" };

const COLS =
  "id, full_name, email, phone, address_line1, city, region, postal_code, source, status, notes, assigned_to, created_at, updated_at, room_type, timeline, budget_range, financing_interest, message, contact_consent_at, utm_source, utm_medium, utm_campaign, utm_term, utm_content, gclid, fbclid, landing_path, referrer, inquiry, service_categories, smart_home, photo_paths, appointments(id, status, starts_at)";

export default async function LeadsPage() {
  const { supabase, profile } = await getSessionProfile();
  if (!["owner", "admin", "consultant"].includes(profile?.role ?? "")) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
      </div>
    );
  }
  const [leads, team] = await Promise.all([
    supabase.from("leads").select(COLS).order("created_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, full_name").in("role", ["owner", "admin", "consultant"]).order("full_name"),
  ]);
  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader eyebrow="Sales" title="Leads and customers" sub="Consultation requests from the website, phone calls and referrals. Follow up, log every call and visit, schedule the consultation, and see which ads bring in customers." />
      {leads.error && (
        <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">
          Couldn&apos;t load leads: {leads.error.message}. If this is a new install, run migration 0006.
        </p>
      )}
      <details className="mt-8 rounded-2xl border border-line p-5">
        <summary className="cursor-pointer text-[14px]">Add a customer</summary>
        <div className="mt-4 max-w-xl">
          <NewCustomer />
        </div>
      </details>
      <div className="mt-10">
        <LeadsView
          leads={(leads.data ?? []) as unknown as LeadRow[]}
          team={(team.data ?? []) as { id: string; full_name: string | null }[]}
          actions={{ updateLead, scheduleLeadConsultation, startConsultation }}
        />
      </div>
    </div>
  );
}
