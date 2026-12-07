import { getSessionProfile } from "@/lib/supabase/server";
import { loadContractorDashboard, loadCustomerDashboard, loadStaffDashboard } from "@/lib/dashboard/queries";
import { CustomerDashboard } from "@/components/app/CustomerDashboard";
import { StaffDashboard } from "@/components/app/StaffDashboard";
import { ContractorDashboard } from "@/components/app/ContractorDashboard";

export const metadata = { title: "Overview" };

export default async function Dashboard() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) return null; // layout redirects
  const role = profile?.role ?? "customer";
  const now = Date.now();

  if (role === "owner" || role === "admin" || role === "consultant") {
    const data = await loadStaffDashboard(supabase, { full_name: profile?.full_name ?? null, role });
    return <StaffDashboard data={data} now={now} />;
  }
  if (role === "contractor") {
    const data = await loadContractorDashboard(supabase, user.id, profile);
    return <ContractorDashboard data={data} now={now} />;
  }
  const data = await loadCustomerDashboard(supabase, user.id, profile);
  return <CustomerDashboard data={data} now={now} />;
}
