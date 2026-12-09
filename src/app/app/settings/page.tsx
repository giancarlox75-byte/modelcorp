import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { ROLE_LABEL } from "@/lib/projects/types";
import { Card, CardHeader, PageHeader } from "@/components/app/ui";
import { SettingsForm } from "./SettingsForm";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, profile } = await getSessionProfile();
  if (!user) return null;
  const role = profile?.role ?? "customer";
  return (
    <div className="mx-auto max-w-[1000px]">
      <PageHeader eyebrow="Settings" title="Your account." />
      <div className="mt-12 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="md:p-9">
          <CardHeader label="Profile" />
          <SettingsForm
            initial={{ full_name: profile?.full_name ?? "", phone: profile?.phone ?? "", company_name: profile?.company_name ?? "" }}
            showCompany={role !== "customer"}
          />
        </Card>
        <Card className="h-fit md:p-9">
          <CardHeader label="Sign-in" />
          <dl className="space-y-5 text-[14px]">
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Email</dt>
              <dd className="mt-1 break-all">{user.email}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Account type</dt>
              <dd className="mt-1">{ROLE_LABEL[role] ?? role}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase tracking-[0.12em] text-white/40">Member since</dt>
              <dd className="mt-1">{new Date(user.created_at).toLocaleDateString("en-US", { month: "long", year: "numeric" })}</dd>
            </div>
          </dl>
        </Card>
        {["owner", "admin", "consultant"].includes(role) && (
          <Card className="md:p-9 lg:col-span-2">
            <CardHeader label="Pricing" />
            <p className="text-[14px] leading-relaxed text-white/60">The planning rates the 3D studio prices designs with. Set them from your partner contractor&apos;s quotes and your supplier prices.</p>
            <Link href="/app/settings/rates" className="mt-5 inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
              Open rate card
            </Link>
          </Card>
        )}
        {["owner", "admin", "consultant"].includes(role) && (
          <Card className="md:p-9 lg:col-span-2">
            <CardHeader label="Services & SmartLiving" />
            <p className="text-[14px] leading-relaxed text-white/60">Service categories for leads, projects and contractor specialties, and the SmartLiving packages shown on the website.</p>
            <Link href="/app/settings/services" className="mt-5 inline-flex h-10 items-center rounded-full bg-white px-5 text-[13.5px] font-medium text-black">
              Manage services
            </Link>
          </Card>
        )}
      </div>
    </div>
  );
}
