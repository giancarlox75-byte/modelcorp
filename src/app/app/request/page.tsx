import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/supabase/server";
import { PageHeader } from "@/components/app/ui";
import { RequestServiceForm } from "@/components/modernization/RequestServiceForm";
import { requestService } from "./actions";

export const metadata = { title: "Request a service" };

export default async function RequestPage({ searchParams }: { searchParams: Promise<{ inquiry?: string }> }) {
  const { inquiry } = await searchParams;
  const { supabase, user, profile } = await getSessionProfile();
  if (!user) redirect("/login");
  const [{ data: cats }, { data: pkgs }] = await Promise.all([
    supabase.from("service_categories").select("key, label").eq("active", true).order("sort"),
    supabase.from("smartliving_packages").select("slug, name").eq("available", true).order("sort"),
  ]);
  return (
    <div className="mx-auto max-w-[900px]">
      <PageHeader
        eyebrow="Request a service"
        title="What would you like to improve?"
        sub="SmartLiving smart-home technology, a remodel, or a Home Intelligence Assessment. Tell us what you have in mind; we'll follow up to schedule a consultation."
      />
      <div className="mt-10">
        <RequestServiceForm
          userId={user.id}
          initialInquiry={["smartliving", "remodel", "assessment", "general"].includes(inquiry ?? "") ? inquiry! : "smartliving"}
          categories={(cats ?? []) as { key: string; label: string }[]}
          packages={(pkgs ?? []) as { slug: string; name: string }[]}
          hasPhone={!!(profile as { phone?: string | null } | null)?.phone}
          action={requestService}
        />
      </div>
      <p className="mt-8 text-[13px] text-white/45">
        Curious first? See <Link href="/smartliving" className="underline underline-offset-2">SmartLiving</Link> and the{" "}
        <Link href="/assessment" className="underline underline-offset-2">Home Intelligence Assessment</Link>.
      </p>
    </div>
  );
}
