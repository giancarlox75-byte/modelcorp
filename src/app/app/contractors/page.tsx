import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole, type ContractorRow } from "@/lib/finance/types";
import { PageHeader } from "@/components/app/ui";
import { ContractorsView } from "@/components/finance/ContractorsView";
import { saveContractor } from "./actions";
import { InvitePanel } from "@/components/contractors/ContractorAdmin";

export const metadata = { title: "Contractors" };

export default async function ContractorsPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
        <p className="mt-4 text-[15px] text-white/50">The contractor directory is for the Model Corp. team.</p>
      </div>
    );
  }

  const [{ data, error }, { data: work }, { data: notes }, { data: invites }] = await Promise.all([
    supabase.from("contractors").select("id, business_name, contact_name, email, phone, trades, is_general_contractor, status, notes, profile_id, created_at, license_number, license_state, insurance_carrier, insurance_expires_on, address").order("business_name"),
    // Which projects each contractor is on (as prime or on a cost line). Finance roles only; others get nothing.
    isFinanceRole(role)
      ? supabase.from("project_costs").select("contractor_id, project_id").not("contractor_id", "is", null)
      : Promise.resolve({ data: [] as { contractor_id: string; project_id: string }[] }),
    supabase.from("contractor_notes").select("contractor_id, body"),
    isFinanceRole(role) ? supabase.from("contractor_invites").select("id, email, expires_at, accepted_at, business_name").is("contractor_id", null).order("created_at", { ascending: false }).limit(20) : Promise.resolve({ data: [] }),
  ]);
  const noteBy = new Map(((notes ?? []) as { contractor_id: string; body: string }[]).map((n) => [n.contractor_id, n.body]));

  const projectCount: Record<string, number> = {};
  const seen = new Set<string>();
  for (const w of work ?? []) {
    const k = `${w.contractor_id}:${w.project_id}`;
    if (seen.has(k)) continue;
    seen.add(k);
    projectCount[w.contractor_id] = (projectCount[w.contractor_id] ?? 0) + 1;
  }

  const rows = ((data ?? []) as ContractorRow[]).map((r) => ({ ...r, notes: noteBy.get(r.id) ?? null }));
  return (
    <div className="mx-auto max-w-[1320px]">
      <PageHeader
        eyebrow="Construction partners"
        title="Contractors"
        sub="The general contractors and trade subcontractors who build Model Corp. projects. Open one to review documents, verify, invite them to the portal, and see their work and payments."
      />
      {error && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn't load contractors: {error.message}</p>}
      {isFinanceRole(role) && (
        <details className="mt-8 rounded-2xl border border-line p-5">
          <summary className="cursor-pointer text-[14px]">Invite a new contractor to the portal</summary>
          <div className="mt-4">
            <InvitePanel contractorId={null} invites={(invites ?? []) as { id: string; email: string | null; expires_at: string; accepted_at: string | null; business_name: string | null }[]} hasLogin={false} />
          </div>
        </details>
      )}
      <div className="mt-10">
        <ContractorsView rows={rows} projectCount={projectCount} canEdit={isFinanceRole(role)} save={saveContractor} />
      </div>
    </div>
  );
}
