import type { Metadata } from "next";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { GENERAL_FAQS, SERVICES } from "@/lib/services";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about our free in-home consultations, 3D design, proposals, financing and construction.",
  alternates: { canonical: "/faq" },
};

export default function Faq() {
  return (
    <div className="overflow-x-clip">
      <PageIntro eyebrow="FAQ" title={["Questions,", "answered."]} />
      <section className="mx-auto max-w-[1520px] space-y-24 px-6 pt-28 md:px-12">
        <div className="grid grid-cols-12 gap-x-6 gap-y-8">
          <h2 className="eyebrow col-span-12 md:col-span-3">General</h2>
          <div className="col-span-12 md:col-span-9">
            <FaqList faqs={GENERAL_FAQS} />
          </div>
        </div>
        {SERVICES.map((s) => (
          <div key={s.slug} className="grid grid-cols-12 gap-x-6 gap-y-8">
            <h2 className="eyebrow col-span-12 md:col-span-3">{s.name}</h2>
            <div className="col-span-12 md:col-span-9">
              <FaqList faqs={s.faqs} />
            </div>
          </div>
        ))}
      </section>
      <FaqJsonLd faqs={[...GENERAL_FAQS, ...SERVICES.flatMap((s) => s.faqs)]} />
      <CtaBand />
    </div>
  );
}
