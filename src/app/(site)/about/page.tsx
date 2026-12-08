import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { Reveal } from "@/components/ui/Reveal";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About us",
  description: "Model Corp. is a design-build remodeling company. We design your room with you in 3D, put the price in writing, and manage the build with licensed, insured contractors.",
  alternates: { canonical: "/about" },
};

const BELIEFS = [
  ["Show, don't describe", "Floor plans and sample boards leave too much to imagination. We design the actual room, in 3D, from its real measurements, so the decision is made with your eyes open."],
  ["Put it in writing", "Scope, selections, price and payment schedule are written down before work begins. When something changes, the change is written down and approved first."],
  ["Respect the trades", "Good remodels are built by skilled, licensed people. We work with licensed, insured contractors and give them clear drawings, selections and schedules to work from."],
  ["Keep people informed", "You shouldn't have to chase anyone for an update. Your project portal shows the schedule, photos, documents and messages in one place."],
];

const ROLES = [
  ["Designer", "Visits your home, measures the room, and designs it with you in 3D. Your first point of contact."],
  ["Project manager", "Owns the schedule, coordinates the trades and inspections, and keeps you updated through the build."],
  ["Licensed contractors", "Carpentry, plumbing, electrical, tile and more, performed by licensed, insured professionals."],
  ["Office team", "Proposals, scheduling, payments and documents, so the paperwork is as clean as the finished room."],
];

export default function AboutPage() {
  return (
    <>
      <PageIntro
        eyebrow="About us"
        title={["Remodeling, rebuilt", "around clarity."]}
        sub="Model Corp. is a design-build remodeling company. We bring design, pricing and construction under one roof, and we use modern design and project tools so you know exactly what you're getting before the first wall comes down."
      />

      {/* Story */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-10 lg:grid-cols-12">
          <Reveal className="eyebrow lg:col-span-3">Why we started</Reveal>
          <div className="space-y-6 text-[17px] leading-relaxed text-white/65 lg:col-span-8">
            <Reveal as="p" className="text-[clamp(1.5rem,2.6vw,2.2rem)] leading-[1.2] tracking-[-0.025em] text-white">
              A remodel is one of the largest purchases most families make, and most of them sign the check without ever seeing the result.
            </Reveal>
            <Reveal as="p" delay={60}>
              Homeowners are asked to picture a new kitchen from a sketch, a tile sample and a number on a page. When the finished room doesn&apos;t match what they imagined, or the price moves halfway through, trust is gone.
            </Reveal>
            <Reveal as="p" delay={90}>
              We built Model Corp. to fix that. We design your room in 3D from its real measurements, show you how your choices affect the price, and give you a written proposal before anything is ordered. Then one team manages the build, start to finish.
            </Reveal>
          </div>
        </div>
      </section>

      {/* What we believe */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <Reveal className="eyebrow">What we believe</Reveal>
        <div className="mt-10 grid gap-px overflow-hidden rounded-[22px] border border-line bg-line md:grid-cols-2">
          {BELIEFS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="bg-ink p-7 md:p-9">
              <span className="font-mono text-[11px] text-mute">0{i + 1}</span>
              <p className="mt-6 text-[22px] tracking-[-0.025em]">{t}</p>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/55">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Technology */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Reveal className="eyebrow">How technology helps</Reveal>
            <Reveal as="h2" delay={50} className="display mt-5 text-[clamp(2rem,3.6vw,3.2rem)]">
              Better tools,
              <br />
              <span className="text-mute">fewer surprises.</span>
            </Reveal>
          </div>
          <div className="grid gap-8 sm:grid-cols-2 lg:col-span-7">
            {[
              ["3D design from real measurements", "The same model drives your design, your selections and your price."],
              ["Digital proposals and e-signature", "Clear documents you can review and sign from any device."],
              ["A portal for every project", "Schedule, progress photos, approvals, payments and messages in one login."],
              ["Organized from the field", "Daily progress reports, task tracking and written change orders keep the job on record."],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 40}>
                <div className="flex items-center gap-3">
                  <span className="h-px w-5 bg-white/50" />
                  <p className="text-[16.5px]">{t}</p>
                </div>
                <p className="mt-2.5 text-[14px] leading-relaxed text-white/50">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Who you'll work with */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <Reveal className="eyebrow">Who you&apos;ll work with</Reveal>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="rounded-[22px] border border-line p-6">
              <p className="text-[19px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">{d}</p>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 max-w-2xl text-[13.5px] leading-relaxed text-white/40">
          {site.licenseLine ?? "Construction is performed by licensed, insured contractors. Structural, plumbing, electrical and other regulated work, permits and inspections are handled by appropriately licensed professionals."}
        </p>
      </section>

      {/* Details */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["What we remodel", "Kitchens, bathrooms, basements, living spaces, bedrooms, home offices and laundry rooms.", "/remodeling/kitchens", "Our services"],
            ["How a project runs", "Consultation, 3D design, written proposal, build and walkthrough.", "/how-it-works", "How it works"],
            ["Where we work", site.serviceArea ? `We serve ${site.serviceArea}.` : "Tell us your address when you book and we'll confirm we serve your area.", "/book", "Book a consultation"],
          ].map(([t, d, href, l]) => (
            <Reveal key={t} className="flex flex-col rounded-[22px] border border-line bg-ink-2/40 p-6">
              <p className="eyebrow">{t}</p>
              <p className="mt-4 text-[15px] leading-relaxed text-white/70">{d}</p>
              <Link href={href} className="mt-auto pt-6 text-[14px] text-white/80 hover:text-white">
                {l} →
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      <CtaBand />
    </>
  );
}
