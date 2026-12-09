import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { isFinanceRole } from "@/lib/finance/types";
import type { ServiceCategory, SmartPackage } from "@/lib/modernization";
import { PageHeader } from "@/components/app/ui";
import { ServicesAdmin } from "@/components/modernization/ServicesAdmin";
import { saveCategory, savePackage } from "./actions";

export const metadata = { title: "Services & SmartLiving" };

export default async function ServicesSettingsPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
      </div>
    );
  }
  const [cats, pkgs] = await Promise.all([
    supabase.from("service_categories").select("*").order("sort"),
    supabase.from("smartliving_packages").select("*").order("sort"),
  ]);
  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href="/app/settings" className="text-[13px] text-white/45 hover:text-white">
        ← Settings
      </Link>
      <div className="mt-6">
        <PageHeader
          eyebrow="Services"
          title="Services & SmartLiving."
          sub="The service categories used on leads, projects and contractor specialties, and the SmartLiving packages shown on the website. Package prices are illustrative ranges: the website always says final pricing comes after an assessment."
        />
      </div>
      {(cats.error || pkgs.error) && <p className="mt-6 rounded-xl border border-red-400/40 px-4 py-3 text-[13px] text-red-200">Couldn&apos;t load: {cats.error?.message ?? pkgs.error?.message}. Run migration 0020.</p>}
      <div className="mt-10">
        <ServicesAdmin
          categories={(cats.data ?? []) as ServiceCategory[]}
          packages={(pkgs.data ?? []) as SmartPackage[]}
          canEdit={isFinanceRole(role)}
          actions={{ saveCategory, savePackage }}
        />
      </div>
    </div>
  );
}
