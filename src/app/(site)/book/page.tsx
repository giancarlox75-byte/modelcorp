import type { Metadata } from "next";
import { BookForm } from "@/components/site/BookForm";
import { bookConsultation } from "./actions";
import { site, telHref } from "@/lib/site";
import { INQUIRY_OPTIONS, ROOM_OPTIONS } from "@/lib/leadOptions";
import { getPackages } from "@/lib/smartliving";

export const metadata: Metadata = {
  title: "Schedule a home consultation",
  description: "Remodeling, SmartLiving smart-home technology or a Home Intelligence Assessment: tell us about your home and we'll set up a visit.",
  alternates: { canonical: "/book" },
};

const EXPECT = [
  ["We call you", "to learn about the project and set a time that works."],
  ["We visit your home", "measure, photograph and talk through what you want."],
  ["You see the possibilities", "designs in 3D, finishes, technology and options."],
  ["You get a written proposal", "itemized, with scope and price, before any work begins."],
];

export default async function BookPage({ searchParams }: { searchParams: Promise<{ room?: string; inquiry?: string; package?: string }> }) {
  const { room, inquiry, package: pkg } = await searchParams;
  const initialRoom = ROOM_OPTIONS.some((o) => o.v === room) ? room : undefined;
  const initialInquiry = INQUIRY_OPTIONS.some((o) => o.v === inquiry) ? inquiry : "remodel";
  const packages = (await getPackages()).map((p) => ({ slug: p.slug, name: p.name }));
  const initialPackage = packages.some((p) => p.slug === pkg) ? pkg : undefined;
  return (
    <div className="mx-auto max-w-[1320px] px-6 pb-32 pt-36 md:px-12 md:pt-44">
      <div className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-32">
            <p className="eyebrow">Home consultation</p>
            <h1 className="display mt-6 text-[clamp(2.8rem,6vw,5.2rem)]">
              Let&apos;s talk about
              <br />
              <span>your home.</span>
            </h1>
            <p className="mt-8 max-w-md text-[17px] leading-relaxed text-white/80">
              Tell us a little about your home and what you&apos;d like to improve. We&apos;ll reach out to schedule a visit{site.serviceArea ? ` anywhere in ${site.serviceArea}` : ""}.
            </p>
            <ol className="mt-12 space-y-6 border-t border-line pt-8">
              {EXPECT.map(([t, d], i) => (
                <li key={t} className="flex gap-5">
                  <span className="font-mono text-[11px] text-white/35">0{i + 1}</span>
                  <p className="text-[15px] leading-relaxed text-white/75">
                    <span className="text-white">{t}</span> {d}
                  </p>
                </li>
              ))}
            </ol>
            {site.phone && (
              <p className="mt-10 text-[15px] text-white/75">
                Rather call?{" "}
                <a href={telHref(site.phone)} className="text-white underline underline-offset-4">
                  {site.phone}
                </a>
              </p>
            )}
          </div>
        </div>
        <div className="relative lg:col-span-7">
          <BookForm action={bookConsultation} initialRoom={initialRoom} initialInquiry={initialInquiry} initialPackage={initialPackage} packages={packages} />
        </div>
      </div>
    </div>
  );
}
