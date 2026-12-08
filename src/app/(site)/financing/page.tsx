import type { Metadata } from "next";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Remodel financing",
  description: "Many homeowners pay for their remodel over time. Learn how financing works with your project.",
  alternates: { canonical: "/financing" },
};

export default function Financing() {
  const partner = site.financingPartner;
  return (
    <div className="overflow-x-clip">
      <PageIntro
        eyebrow="Financing"
        title={["Pay for your remodel", "over time."]}
        sub={
          partner
            ? `We offer financing through ${partner}. You can apply on your own or with your designer at your consultation.`
            : "Many homeowners finance their remodel. Your designer can walk you through financing options at your consultation."
        }
      />
      <section className="mx-auto max-w-[1520px] px-6 pt-28 md:px-12">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <div className="col-span-12 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-3 md:col-span-9 md:col-start-4">
            {[
              ["Design first", "Start with your design and written proposal so you know the amount you need."],
              ["Apply", partner ? `Apply with ${partner}. They make the credit decision and set the terms.` : "Apply with the lender. The lender makes the credit decision and sets the terms."],
              ["Build", "Once approved and your proposal is signed, we schedule your project."],
            ].map(([t, d], i) => (
              <div key={t} className="bg-ink p-8">
                <span className="font-mono text-[12px] text-mute">0{i + 1}</span>
                <p className="mt-6 text-[20px] tracking-[-0.025em]">{t}</p>
                <p className="mt-3 text-[14.5px] leading-relaxed text-white/55">{d}</p>
              </div>
            ))}
          </div>
          <div className="col-span-12 space-y-6 md:col-span-9 md:col-start-4">
            {partner && site.financingUrl && (
              <a href={site.financingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-14 items-center rounded-full bg-white px-7 text-[15px] font-medium text-black">
                Apply with {partner} ↗
              </a>
            )}
            <p className="max-w-2xl text-[13px] leading-relaxed text-white/40">
              Financing is subject to credit approval{partner ? ` by ${partner}` : " by the lender"}. {site.name} is not a lender. Rates, terms and eligibility are set by the lender and
              shown to you before you accept any offer.
            </p>
          </div>
        </div>
      </section>
      <CtaBand />
    </div>
  );
}
