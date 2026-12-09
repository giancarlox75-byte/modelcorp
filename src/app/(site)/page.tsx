import Link from "next/link";
import { Hero } from "@/components/landing/Hero";
import { StudioDemo } from "@/components/landing/StudioDemo";
import { Reveal } from "@/components/ui/Reveal";
import { CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { HomeAdvantageSteps, SectionHead, WhyGrid } from "@/components/site/brand";
import { ControlPanelDemo } from "@/components/site/smart/ControlPanelDemo";
import { GENERAL_FAQS, SERVICES } from "@/lib/services";
import { ASSESSMENT_EXAMPLE, ENERGY_ITEMS, PHILOSOPHY, PURPOSE_HELPS, SMART_CATEGORIES } from "@/lib/brand";
import { site } from "@/lib/site";
import { BusinessJsonLd } from "@/components/site/BusinessJsonLd";

const RENDERS: Record<string, string> = {
  kitchens: "/renders/kitchen.webp",
  bathrooms: "/renders/bathroom.webp",
  basements: "/renders/basement.webp",
  "living-spaces": "/renders/living-room.webp",
};

const MORE_REMODELING = ["Flooring", "Painting", "Cabinetry", "Countertops", "Interior renovations", "Windows & doors", "Whole-home renovations"];

export default function Home() {
  const faqs = GENERAL_FAQS.slice(0, 5);
  return (
    <div className="relative overflow-x-clip">
      <Hero />

      {/* ─── Purpose ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="01" label="Our purpose" title="We help homeowners get more out of their homes." />
        <div className="grid gap-12 md:grid-cols-12">
          <div className="space-y-5 text-[17px] leading-relaxed text-white/80 md:col-span-6 md:col-start-4">
            <Reveal as="p">
              A home is one of the largest investments most people make, yet improving it can be confusing, expensive and hard to coordinate. A new kitchen, modern
              bathrooms, better lighting, smart-home technology, stronger security, more efficient heating and cooling: each usually means more research, more
              contractors, more schedules and more estimates to decode.
            </Reveal>
            <Reveal as="p" delay={60}>
              ModelCorp brings home improvement, remodeling, design, smart-home technology and modernization together under one coordinated company.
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

      {/* ─── Why ModelCorp ────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead
          n="02"
          label="Why ModelCorp"
          title="A Better Way to Improve Your Home."
          sub="Your home deserves more than disconnected upgrades and complicated projects. ModelCorp brings design, renovation, technology, and home improvement together to make the entire process more thoughtful, transparent, and manageable."
        />
        <WhyGrid />
      </section>

      {/* ─── Services ─────────────────────────────────────────────── */}
      <section id="services" className="mx-auto max-w-[1320px] scroll-mt-24 px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="03" label="Our services" title="Remodeling, technology and efficiency. Planned together." />

        <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-line pb-4">
          <h3 className="text-[26px] tracking-[-0.02em] md:text-[30px]">Remodeling &amp; Renovation</h3>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Images: sample rooms from our 3D design studio</p>
        </div>
        <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s, i) => (
            <Reveal key={s.slug} delay={(i % 4) * 50}>
              <Link href={`/remodeling/${s.slug}`} className="group block">
                <div className="relative overflow-hidden bg-[#e9e9e7]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={RENDERS[s.slug]}
                    alt={`${s.name}: a sample room from our 3D design studio`}
                    loading="lazy"
                    className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]"
                  />
                </div>
                <div className="mt-4 flex items-baseline justify-between gap-4">
                  <h4 className="text-[20px] leading-tight tracking-[-0.02em]">{s.name}</h4>
                  <span className="font-mono text-[11px] uppercase tracking-[0.14em] transition-transform duration-300 group-hover:translate-x-1">View →</span>
                </div>
                <p className="mt-2 text-[14.5px] leading-relaxed text-white/75">{s.intro}</p>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-[14.5px] text-white/80">
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Also: </span>
          {MORE_REMODELING.join(" · ")}
        </p>

        <div className="mt-16 grid gap-6 lg:grid-cols-2">
          <Reveal>
            <Link href="/smartliving" className="group block h-full border border-line-strong bg-white p-7 text-black transition-colors md:p-10">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/60">ModelCorp SmartLiving</p>
              <h3 className="display mt-6 text-[clamp(2rem,3.4vw,3rem)]">A Smarter Home Starts Here.</h3>
              <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-black/75">
                Control systems, lighting, security, climate, water protection, automated shades and energy monitoring, designed as one system for your home.
              </p>
              <p className="mt-8 inline-flex items-center gap-2 text-[15px] font-medium">
                Explore SmartLiving <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </p>
            </Link>
          </Reveal>
          <Reveal delay={60}>
            <Link href="/energy" className="group block h-full border border-line-strong p-7 transition-colors hover:border-white/50 md:p-10">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Home Energy &amp; Efficiency</p>
              <h3 className="display mt-6 text-[clamp(2rem,3.4vw,3rem)]">Comfort that costs less to run.</h3>
              <ul className="mt-6 grid grid-cols-2 gap-x-6 gap-y-2 text-[14.5px] text-white/80">
                {ENERGY_ITEMS.slice(0, 6).map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
              <p className="mt-8 inline-flex items-center gap-2 text-[15px] font-medium">
                Energy &amp; efficiency <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
              </p>
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ─── Home Advantage ───────────────────────────────────────── */}
      <section id="home-advantage" className="mx-auto max-w-[1320px] scroll-mt-24 px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead
          n="04"
          label="ModelCorp Home Advantage"
          title="A Smarter Approach to Improving Your Home."
          sub="Six steps that take you from a first conversation to a finished project, and keep supporting your home after that."
        />
        <HomeAdvantageSteps />
      </section>

      {/* ─── SmartLiving ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead
          n="05"
          label="ModelCorp SmartLiving"
          title="A Smarter Home Starts Here."
          sub="Not a box of gadgets: a home that responds to how you live. One screen for lighting, shades, climate, locks and security, with scenes like Good Morning, Away, Movie Night and Good Night."
        />
        <div className="grid items-start gap-10 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <ControlPanelDemo compact />
          </Reveal>
          <Reveal delay={60} className="lg:col-span-5">
            <ul className="divide-y divide-line border-y border-line">
              {SMART_CATEGORIES.map((c) => (
                <li key={c.k} className="py-4">
                  <p className="text-[17px] tracking-[-0.01em]">{c.t}</p>
                  <p className="mt-1 text-[14px] leading-relaxed text-white/70">{c.d}</p>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/smartliving" className="inline-flex h-12 items-center bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85">
                SmartLiving & packages →
              </Link>
              <Link href="/book?inquiry=smartliving" className="inline-flex h-12 items-center border border-white/40 px-6 text-[15px] transition-colors hover:border-white">
                Request a SmartLiving consultation
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── Home Intelligence Assessment ─────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead
          n="06"
          label="Home Intelligence Assessment"
          title="Understand your home before you change it."
          sub="A thorough look at your home's condition, remodeling opportunities, technology, security, lighting, comfort, water protection, energy and electrical, matched to your priorities. You receive a written report with recommendations, optional upgrades and estimated cost ranges."
        />
        <div className="grid gap-px border border-line bg-line md:grid-cols-12">
          <Reveal className="bg-ink p-7 md:col-span-5 md:p-10">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Example</p>
            <p className="mt-6 text-[clamp(1.4rem,2.4vw,2rem)] leading-[1.2] tracking-[-0.02em]">&ldquo;I bought a 25-year-old house and want to modernize it.&rdquo;</p>
            <p className="mt-6 text-[15px] leading-relaxed text-white/75">
              Recommendations are prioritized and priced as ranges, with any specialist requirements noted. Energy savings are only mentioned where they can be
              reasonably supported, and rebates only when verified.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/book?inquiry=assessment" className="inline-flex h-12 items-center bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85">
                Request an assessment →
              </Link>
              <Link href="/assessment" className="inline-flex h-12 items-center border-b border-white text-[15px]">
                What&apos;s included
              </Link>
            </div>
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

      {/* ─── Studio ───────────────────────────────────────────────── */}
      <section id="studio" className="mx-auto max-w-[1320px] scroll-mt-24 px-3 pt-28 md:px-10 md:pt-40">
        <div className="px-3 md:px-0">
          <SectionHead n="07" label="Visualize it" title="See the possibilities first." sub="A sample bathroom in the same 3D studio we use at your consultation. Select a fixture to move it, change the finishes, and watch the planning estimate update." />
        </div>
        <Reveal>
          <StudioDemo />
        </Reveal>
        <p className="mt-4 px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white/60 md:px-0">Sample room and planning estimate. Your final price comes in a written proposal after we measure your home.</p>
      </section>

      {/* ─── Financing ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <Reveal className="grid gap-6 bg-paper p-8 text-ink md:grid-cols-12 md:p-12">
          <div className="md:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/60">Financing</p>
            <h2 className="display mt-5 text-[clamp(2rem,3.6vw,3.2rem)]">Pay for it over time.</h2>
          </div>
          <div className="flex flex-col justify-end md:col-span-5">
            <p className="text-[16px] leading-relaxed text-black/75">
              {site.financingPartner ? `Financing is available through ${site.financingPartner}, subject to credit approval.` : "Many homeowners finance their improvements. Ask about financing options at your consultation."}
            </p>
            <Link href="/financing" className="mt-6 inline-flex h-12 w-fit items-center bg-ink px-6 text-[15px] text-white">
              About financing →
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ─── FAQ ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="08" label="Questions" title="Good questions to ask." />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-9 lg:col-start-4">
            <FaqList faqs={faqs} />
            <Link href="/faq" className="mt-8 inline-block border-b border-white pb-1 text-[15px]">
              All questions →
            </Link>
          </div>
        </div>
        <FaqJsonLd faqs={faqs} />
      </section>

      <CtaBand />
      <BusinessJsonLd />
    </div>
  );
}
