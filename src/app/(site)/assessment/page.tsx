import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { SectionHead } from "@/components/site/brand";
import { Reveal } from "@/components/ui/Reveal";
import { ASSESSMENT_AREAS_PUBLIC, ASSESSMENT_EXAMPLE } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Home Intelligence Assessment",
  description:
    "A whole-home review of condition, remodeling opportunities, smart-home technology, security, lighting, comfort, water protection, energy and electrical, with a written report of prioritized recommendations and cost ranges.",
  alternates: { canonical: "/assessment" },
};

const REPORT = [
  ["Recommended improvements", "What we'd suggest and why, grouped by area."],
  ["Optional upgrades", "Worth considering, but not essential. Clearly marked."],
  ["Estimated cost ranges", "Ranges, not quotes. Exact pricing comes in a written proposal."],
  ["Priority levels", "What to do now, what can wait, and what makes sense to combine."],
  ["Specialist requirements", "Where licensed electricians, plumbers, HVAC or other specialists are needed."],
  ["Verified rebates", "Rebate or incentive programs, mentioned only when confirmed, with a source."],
];

const STEPS = [
  ["Book", "Tell us about the home and what you'd like to improve."],
  ["Walkthrough", "We visit and look at the home room by room, plus the panel, HVAC, network and exterior."],
  ["Report", "You receive a written report online, with recommendations you can mark as interested or not now."],
  ["Proposal", "Pick what you want to pursue. We turn it into an itemized proposal, and you decide from there."],
];

export default function AssessmentPage() {
  return (
    <>
      <PageIntro
        eyebrow="Home Intelligence Assessment"
        title={["Understand your home", "before you change it."]}
        sub="A whole-home review that looks at remodeling, technology, comfort, security and energy together, so you can decide what to do first, with clear priorities and cost ranges."
      />

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="01" label="What we evaluate" title="Ten areas, one picture." />
        <ol className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-5">
          {ASSESSMENT_AREAS_PUBLIC.map((a, i) => (
            <Reveal as="li" key={a} delay={(i % 5) * 30} className="bg-ink p-6">
              <span className="font-mono text-[11px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-6 text-[17px] leading-snug tracking-[-0.01em]">{a}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="02" label="Your report" title="A written plan, not a sales pitch." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {REPORT.map(([t, d], i) => (
            <Reveal key={t} delay={(i % 3) * 40} className="border border-line p-6">
              <p className="text-[19px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/75">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-px border border-line bg-line md:grid-cols-12">
          <Reveal className="bg-ink p-7 md:col-span-5 md:p-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Example</p>
            <p className="mt-6 text-[clamp(1.4rem,2.4vw,2rem)] leading-[1.2] tracking-[-0.02em]">&ldquo;I bought a 25-year-old house and want to modernize it.&rdquo;</p>
          </Reveal>
          <Reveal delay={60} className="bg-ink p-7 md:col-span-7 md:p-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Possible recommendations</p>
            <ol className="mt-4">
              {ASSESSMENT_EXAMPLE.map((r, i) => (
                <li key={r} className="flex gap-5 border-t border-line py-3 text-[16px]">
                  <span className="pt-0.5 font-mono text-[12px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
                  {r}
                </li>
              ))}
            </ol>
            <p className="mt-4 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/55">Illustrative. Your recommendations depend on your home.</p>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="03" label="How it works" title="Four steps." />
        <ol className="grid gap-px border border-line bg-line md:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <Reveal as="li" key={t} delay={i * 40} className="bg-ink p-6">
              <span className="font-mono text-[11px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-6 text-[19px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/75">{d}</p>
            </Reveal>
          ))}
        </ol>
        <p className="mt-6 max-w-2xl text-[13.5px] leading-relaxed text-white/60">
          Energy savings are only mentioned where they can be reasonably supported. We don&apos;t promise guaranteed savings, returns or resale value.
        </p>
        <Link href="/book?inquiry=assessment" className="mt-8 inline-flex h-12 items-center bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85">
          Request an assessment →
        </Link>
      </section>

      <CtaBand kicker={["Home Intelligence Assessment", "Written report · Prioritized recommendations"]} title={["See your home", "clearly."]} href="/book?inquiry=assessment" text="Book an assessment and we'll walk the home with you, then send a written report with prioritized recommendations." />
    </>
  );
}
