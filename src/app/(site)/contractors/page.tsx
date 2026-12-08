import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";

export const metadata: Metadata = {
  title: "Contractors: work with us",
  description: "Licensed trade contractors: receive designed, measured remodeling projects with clear scopes.",
  alternates: { canonical: "/contractors" },
};

export default function Contractors() {
  return (
    <div className="overflow-x-clip pb-40">
      <PageIntro
        eyebrow="For contractors"
        title={["Projects that arrive", "already designed."]}
        sub="We design remodels with homeowners in 3D, then bring in licensed, insured contractors to build them. Every project comes with photos, measurements, an approved design and a clear scope."
      />
      <section className="mx-auto max-w-[1520px] px-6 pt-24 md:px-12">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <ul className="col-span-12 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-2 md:col-span-9 md:col-start-4">
            {[
              ["Designed scope", "An approved 3D design, selections and a material list, not a vague wish list."],
              ["Site information", "Photos and measurements from the consultation, for you to verify."],
              ["Clear expectations", "Licensing, insurance and credentials are kept on file and checked."],
              ["Steady work", "Projects in kitchens, bathrooms, basements and living spaces."],
            ].map(([t, d]) => (
              <li key={t} className="bg-ink p-8">
                <p className="text-[20px] tracking-[-0.025em]">{t}</p>
                <p className="mt-3 text-[14.5px] leading-relaxed text-white/55">{d}</p>
              </li>
            ))}
          </ul>
          <div className="col-span-12 md:col-span-9 md:col-start-4">
            <Link href="/signup?role=contractor" className="inline-flex h-14 items-center rounded-full bg-white px-7 text-[15px] font-medium text-black">
              Apply as a contractor →
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
