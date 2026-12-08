import Link from "next/link";
import { getSessionProfile } from "@/lib/supabase/server";
import { DEFAULT_RATES } from "@/lib/estimate/scene";
import { RATE_GROUPS } from "@/lib/estimate/rate-labels";
import { PageHeader } from "@/components/app/ui";
import { RateCardForm } from "@/components/settings/RateCardForm";
import { saveRateCard } from "./actions";

export const metadata = { title: "Rate card" };

export default async function RateCardPage() {
  const { supabase, profile } = await getSessionProfile();
  const role = profile?.role ?? "customer";
  if (!["owner", "admin", "consultant"].includes(role)) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <h1 className="display text-[2.4rem]">Staff only.</h1>
      </div>
    );
  }
  const { data } = await supabase.rpc("get_rate_card");
  const card = (data ?? {}) as { rates?: Record<string, number>; reviewed_on?: string | null; note?: string | null };
  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href="/app/settings" className="text-[13px] text-white/45 hover:text-white">
        ← Settings
      </Link>
      <div className="mt-6">
        <PageHeader
          eyebrow="Rate card"
          title="Planning rates."
          sub="The 3D studio prices every design from these rates. They are planning numbers for the first conversation, not a bid: set them from your partner contractor's quotes and your supplier prices, and review them every few months. The final price always comes from the contractor's quote."
        />
      </div>
      <div className="mt-10">
        <RateCardForm
          groups={RATE_GROUPS}
          defaults={DEFAULT_RATES}
          overrides={card.rates ?? {}}
          reviewedOn={card.reviewed_on ?? ""}
          note={card.note ?? ""}
          canEdit={role === "owner" || role === "admin"}
          action={saveRateCard}
        />
      </div>
    </div>
  );
}
