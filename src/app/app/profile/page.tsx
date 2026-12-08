import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { Card, CardHeader, PageHeader, Pill } from "@/components/app/ui";
import { MyProfileForm } from "@/components/contractors/MyProfileForm";
import { CredentialsPanel, type Credential } from "@/components/contractors/ContractorAdmin";

export const metadata = { title: "Company profile" };

const STATUS: Record<string, { t: string; d: string; tone: "default" | "solid" | "warn" | "ok" }> = {
  pending: { t: "In review", d: "Upload your license and insurance certificate below. Model Corp. reviews them before you're assigned work.", tone: "solid" },
  verified: { t: "Verified", d: "Your documents are reviewed. Keep them current: an expired document needs a new upload.", tone: "ok" },
  rejected: { t: "Not approved", d: "Contact Model Corp. if you think this is a mistake.", tone: "warn" },
  suspended: { t: "Suspended", d: "Contact Model Corp. to resolve this.", tone: "warn" },
};

export default async function ProfilePage() {
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  if (profile?.role !== "contractor") redirect("/app/settings");

  const { data: biz } = await supabase
    .from("contractors")
    .select("id, business_name, contact_name, phone, email, address, trades, service_areas, license_number, license_state, insurance_carrier, insurance_expires_on, status")
    .eq("profile_id", user.id)
    .maybeSingle();

  let creds: Credential[] = [];
  let urls: Record<string, string> = {};
  if (biz) {
    const { data } = await supabase.from("contractor_credentials").select("id, kind, number, issuer, expires_on, storage_path, reviewed, reviewed_at, review_note, created_at").eq("contractor_id", biz.id).order("created_at", { ascending: false });
    creds = (data ?? []) as Credential[];
    const paths = creds.map((c) => c.storage_path).filter(Boolean) as string[];
    const { data: signed } = paths.length ? await supabase.storage.from("contractor-docs").createSignedUrls(paths, 3600) : { data: [] };
    urls = Object.fromEntries((signed ?? []).filter((s) => s.signedUrl && s.path).map((s) => [s.path!, s.signedUrl as string]));
  }
  const st = biz ? STATUS[biz.status] ?? STATUS.pending : null;

  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader eyebrow="Contractor" title={biz ? biz.business_name : "Apply to work with Model Corp."} sub={biz ? undefined : "Tell us about your company. After you submit, upload your license and insurance certificate for review."} />
      {st && (
        <div className="mt-8 flex items-start gap-3 rounded-2xl border border-white/10 p-5">
          <Pill tone={st.tone}>{st.t}</Pill>
          <p className="text-[13.5px] text-white/55">{st.d}</p>
        </div>
      )}
      <div className="mt-6 space-y-4">
        {biz && (
          <Card>
            <CardHeader label="Licenses, insurance and documents" />
            <CredentialsPanel contractorId={biz.id} userId={user.id} creds={creds} urls={urls} canReview={false} uploadFolder={user.id} />
          </Card>
        )}
        <Card>
          <CardHeader label={biz ? "Company details" : "Company"} />
          <MyProfileForm biz={biz as never} defaults={{ name: profile?.full_name ?? "", email: user.email ?? "" }} />
        </Card>
      </div>
    </div>
  );
}
