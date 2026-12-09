import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { HomeAdvantageSteps, SectionHead, WhyGrid } from "@/components/site/brand";
import { Reveal } from "@/components/ui/Reveal";
import { LICENSED_WORK_NOTE, PHILOSOPHY, PILLARS, PURPOSE_HELPS } from "@/lib/brand";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "About us",
  description:
    "ModelCorp is a home improvement and modernization company. We bring remodeling, design, smart-home technology and efficiency upgrades together through one coordinated experience.",
  alternates: { canonical: "/about" },
};

const COMMITMENTS = [
  ["Thoughtful planning", "We start by understanding the home and the people in it, then recommend what's worth doing, in a sensible order. We won't push upgrades you don't need."],
  ["Clear, written proposals", "Recommended work, optional upgrades, equipment, materials, labor and timelines are itemized. Changes are written down and approved before they happen."],
  ["Coordinated projects", "We coordinate qualified contractors and specialists, schedules, materials and communication, and review the finished work with you."],
  ["Honest expectations", "We don't promise guaranteed energy savings, returns or resale value. Where savings can be estimated, we show how; rebates are mentioned only when verified."],
];

const ROLES = [
  ["Your consultant", "Visits your home, learns your goals and helps you explore designs, finishes and technology. Your first point of contact."],
  ["Project manager", "Owns the schedule, coordinates contractors, specialists, deliveries and inspections, and keeps you updated."],
  ["Qualified professionals", "Carpentry, tile, electrical, plumbing, HVAC, low-voltage and smart-home installation, by appropriately qualified and licensed people."],
  ["Office team", "Proposals, scheduling, payments, documents and records, so the paperwork is as clean as the finished work."],
];

export default function AboutPage() {
  return (
    <>
      <PageIntro
        eyebrow="About ModelCorp"
        title={["Smarter Homes. Better Living.", "Lasting Value."]}
        sub="ModelCorp is a modern home improvement and modernization company. We help homeowners transform, improve and modernize their homes through renovation, intelligent technology and professionally coordinated home solutions."
      />

      {/* Why we exist */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="Why ModelCorp exists" title="To help homeowners get more out of their homes." />
        <div className="grid gap-12 md:grid-cols-12">
          <div className="space-y-6 text-[17px] leading-relaxed text-white/80 md:col-span-6 md:col-start-4">
            <Reveal as="p">
              A home is one of the largest investments most people make. Yet improving it can be confusing, expensive and difficult to coordinate. Homeowners
              research products, compare contractors, juggle schedules, decode estimates and try to work out which improvements are actually worth making.
            </Reveal>
            <Reveal as="p" delay={60}>
              ModelCorp simplifies that. We bring home improvement, remodeling, design, smart-home technology and modernization together under one coordinated
              company, so you deal with one team and one plan.
            </Reveal>
            <Reveal as="p" delay={90} className="border-l border-white pl-5 text-[clamp(1.35rem,2.2vw,1.8rem)] leading-[1.25] tracking-[-0.02em] text-white">
              {PHILOSOPHY}
            </Reveal>
          </div>
          <Reveal delay={60} className="md:col-span-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">We help you</p>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {PURPOSE_HELPS.map((h) => (
                <li key={h} className="py-3 text-[14.5px] text-white/85">
                  {h}
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* What the tagline means */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="What we stand for" title="Three promises in one line." />
        <div className="grid gap-px border border-line bg-line md:grid-cols-3">
          {PILLARS.map((p, i) => (
            <Reveal key={p.t} delay={i * 50} className={`p-7 md:p-9 ${i === 1 ? "bg-white text-black" : "bg-ink"}`}>
              <h3 className="display text-[clamp(1.9rem,3vw,2.6rem)]">{p.t}.</h3>
              <p className={`mt-5 text-[15.5px] leading-relaxed ${i === 1 ? "text-black/75" : "text-white/80"}`}>{p.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Why choose us */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="Our approach" title="A Better Way to Improve Your Home." />
        <WhyGrid />
      </section>

      {/* Home Advantage */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="ModelCorp Home Advantage" title="A Smarter Approach to Improving Your Home." />
        <HomeAdvantageSteps />
      </section>

      {/* Commitments */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="Our commitments" title="Planned carefully. Coordinated properly." />
        <div className="grid gap-px border border-line bg-line md:grid-cols-2">
          {COMMITMENTS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="bg-ink p-7 md:p-9">
              <span className="font-mono text-[11px] text-white/50">0{i + 1}</span>
              <p className="mt-6 text-[22px] tracking-[-0.025em]">{t}</p>
              <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-white/75">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Who you'll work with */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="Who you'll work with" title="One team, the right specialists." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="border border-line p-6">
              <p className="text-[19px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/75">{d}</p>
            </Reveal>
          ))}
        </div>
        <p className="mt-6 max-w-2xl text-[13.5px] leading-relaxed text-white/65">{site.licenseLine ?? LICENSED_WORK_NOTE}</p>
      </section>

      {/* Details */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["What we do", "Remodeling and renovation, SmartLiving smart-home technology, and home energy and efficiency improvements.", "/#services", "Our services"],
            ["How a project runs", "Consultation, discovery, design, a written plan, coordinated work and ongoing support.", "/how-it-works", "How it works"],
            ["Where we work", site.serviceArea ? `We serve ${site.serviceArea}.` : "Tell us your address when you book and we'll confirm we serve your area.", "/book", "Schedule a consultation"],
          ].map(([t, d, href, l]) => (
            <Reveal key={t} className="flex flex-col border border-line p-6">
              <p className="eyebrow">{t}</p>
              <p className="mt-4 text-[15px] leading-relaxed text-white/80">{d}</p>
              <Link href={href} className="mt-auto pt-6 text-[14px] text-white hover:text-white/80">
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
