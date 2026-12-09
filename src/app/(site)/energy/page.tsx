import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { SectionHead } from "@/components/site/brand";
import { Reveal } from "@/components/ui/Reveal";
import { ENERGY_ITEMS, LICENSED_WORK_NOTE } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Home energy & efficiency",
  description:
    "Understand how your home uses energy and plan sensible efficiency improvements: monitoring, smart panels, thermostats, HVAC, insulation, windows, solar and batteries, coordinated by ModelCorp.",
  alternates: { canonical: "/energy" },
};

const AREAS = [
  { t: "See where energy goes", d: "Whole-home and circuit-level monitoring, including smart electrical panels, show which systems use the most energy and when." },
  { t: "Comfort and control", d: "Smart thermostats, zoning where your system supports it, and humidity and air-quality monitoring." },
  { t: "The building itself", d: "Insulation, air sealing and window upgrades are often best planned alongside a remodel, when walls and ceilings are already open." },
  { t: "Heating and cooling", d: "HVAC modernization, evaluated and installed by licensed HVAC professionals we coordinate." },
  { t: "Solar and storage", d: "Solar, home batteries, backup power and EV charging management through qualified partners, planned with your panel capacity in mind." },
  { t: "Rebates and incentives", d: "We point out rebate and incentive programs only after confirming they're current and that your project may qualify." },
];

export default function EnergyPage() {
  return (
    <>
      <PageIntro
        eyebrow="Home energy & efficiency"
        title={["Understand your energy.", "Then improve it."]}
        sub="Energy improvements work best when they're planned with the rest of the house. We help you see how your home uses energy and which upgrades are worth considering, then coordinate the work."
      />

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="01" label="What we look at" title="Six places to start." />
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((a, i) => (
            <Reveal key={a.t} delay={(i % 3) * 40} className="bg-ink p-7">
              <span className="font-mono text-[11px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-6 text-[20px] tracking-[-0.02em]">{a.t}</p>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/75">{a.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <SectionHead n="02" label="Services" title="What can be part of your project." />
          </div>
          <div className="md:col-span-7">
            <ul className="divide-y divide-line border-y border-line">
              {ENERGY_ITEMS.map((x) => (
                <li key={x} className="py-3.5 text-[16px]">
                  {x}
                </li>
              ))}
            </ul>
            <p className="mt-6 text-[14px] leading-relaxed text-white/65">
              Some of these services are offered through qualified partners and may not be available for every home. We&apos;ll tell you what applies to yours.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <Reveal className="grid gap-8 border border-line-strong p-8 md:grid-cols-12 md:p-12">
          <div className="md:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Straight talk</p>
            <h2 className="display mt-5 text-[clamp(1.8rem,3vw,2.6rem)]">No promised savings.</h2>
          </div>
          <div className="space-y-4 text-[15.5px] leading-relaxed text-white/80 md:col-span-7">
            <p>
              Energy use depends on your home, your equipment, the weather and how you live. Where savings can reasonably be estimated, we show the
              assumptions behind the estimate. We don&apos;t promise guaranteed savings, returns or resale value.
            </p>
            <p>{LICENSED_WORK_NOTE}</p>
          </div>
        </Reveal>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/assessment" className="inline-flex h-12 items-center border border-white/40 px-6 text-[15px] transition-colors hover:border-white">
            Home Intelligence Assessment →
          </Link>
          <Link href="/smartliving" className="inline-flex h-12 items-center border border-white/40 px-6 text-[15px] transition-colors hover:border-white">
            SmartLiving energy monitoring →
          </Link>
        </div>
      </section>

      <CtaBand title={["Start with how", "your home works."]} href="/book?inquiry=assessment" text="An assessment looks at energy alongside comfort, technology and remodeling, so improvements are planned together." />
    </>
  );
}
