import Link from "next/link";
import { Hero } from "@/components/landing/Hero";
import { StudioDemo } from "@/components/landing/StudioDemo";
import { Reveal } from "@/components/ui/Reveal";
import { CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { GENERAL_FAQS, PROCESS, SERVICES } from "@/lib/services";
import { site } from "@/lib/site";
import { BusinessJsonLd } from "@/components/site/BusinessJsonLd";

const ROOMS = ["Kitchens", "Bathrooms", "Basements", "Living rooms", "Bedrooms", "Home offices", "Laundry rooms"];

export default function Home() {
  const faqs = GENERAL_FAQS.slice(0, 5);
  return (
    <div className="relative overflow-x-clip">
      <Hero />

      {/* ─── Rooms marquee ─────────────────────────────────────────── */}
      <section className="mt-28 border-y border-line py-7 md:mt-40">
        <div className="flex overflow-hidden">
          <div className="marquee flex shrink-0 gap-16 pr-16 text-[clamp(1.5rem,3vw,2.5rem)] tracking-[-0.03em] text-white/30">
            {[...ROOMS, ...ROOMS, ...ROOMS].map((r, i) => (
              <span key={i} className="flex items-center gap-16 whitespace-nowrap">
                {r} <span className="text-white/15">/</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Services ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="mb-16 grid grid-cols-12 gap-x-6 gap-y-8 md:mb-24">
          <Reveal className="eyebrow col-span-12 md:col-span-3">What we remodel</Reveal>
          <Reveal as="h2" delay={60} className="display col-span-12 text-[clamp(2.6rem,5.6vw,5.5rem)] md:col-span-9">
            Every room,
            <br />
            <span className="text-mute">designed first.</span>
          </Reveal>
        </div>
        <div className="grid gap-px overflow-hidden rounded-[28px] border border-line bg-line md:grid-cols-2">
          {SERVICES.map((s, i) => (
            <Reveal key={s.slug} delay={i * 50} className="bg-ink">
              <Link href={`/remodeling/${s.slug}`} className="group flex h-full flex-col p-8 md:p-12">
                <span className="font-mono text-[12px] text-mute">0{i + 1}</span>
                <h3 className="mt-10 text-[clamp(2rem,3.4vw,3rem)] leading-[1.02] tracking-[-0.04em]">{s.name}</h3>
                <p className="mt-5 max-w-md text-[15px] leading-relaxed text-white/55">{s.intro}</p>
                <ul className="mt-8 flex flex-wrap gap-2">
                  {s.scope.slice(0, 4).map((x) => (
                    <li key={x.t} className="rounded-full border border-line-strong px-3.5 py-1.5 text-[12.5px] text-white/65">
                      {x.t}
                    </li>
                  ))}
                </ul>
                <span className="mt-10 inline-flex items-center gap-2 text-[15px] md:mt-auto md:pt-10">
                  <span className="border-b border-white/30 pb-1 transition-colors group-hover:border-white">Explore {s.name.split(" ")[0].toLowerCase()}</span>
                  <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── Problem ───────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 py-40 md:px-12 md:py-56">
        <div className="grid grid-cols-12 gap-x-6">
          <Reveal className="eyebrow col-span-12 mb-10 md:col-span-3">Why we&apos;re different</Reveal>
          <Reveal as="p" delay={80} className="col-span-12 text-[clamp(1.9rem,4.2vw,4rem)] leading-[1.08] tracking-[-0.035em] md:col-span-9">
            A remodel is one of the biggest purchases you&apos;ll make,{" "}
            <span className="text-mute">and most people never see it until it&apos;s built.</span> We design your room in 3D with you first, so you
            know exactly what you&apos;re getting and what it costs.
          </Reveal>
        </div>
      </section>

      {/* ─── Process ───────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 md:px-12">
        <div className="grid grid-cols-12 gap-x-6">
          <div className="col-span-12 mb-16 md:col-span-4 md:mb-0">
            <div className="md:sticky md:top-36">
              <Reveal className="eyebrow mb-8">How it works</Reveal>
              <Reveal as="h2" delay={60} className="display text-[clamp(2.6rem,5vw,4.75rem)]">
                Four steps.
                <br />
                <span className="text-mute">No surprises.</span>
              </Reveal>
              <Link href="/how-it-works" className="mt-10 inline-block border-b border-white/30 pb-1 text-[15px] hover:border-white">
                The full process →
              </Link>
            </div>
          </div>
          <ol className="col-span-12 md:col-span-7 md:col-start-6">
            {PROCESS.map((s, i) => (
              <Reveal as="li" key={s.t} delay={i * 40} className="group grid grid-cols-7 gap-x-6 border-t border-line py-12 last:border-b md:py-16">
                <span className="col-span-1 pt-2 font-mono text-[12px] text-mute">0{i + 1}</span>
                <div className="col-span-6">
                  <h3 className="text-[clamp(1.75rem,3vw,2.6rem)] tracking-[-0.03em] transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:translate-x-2">{s.t}</h3>
                  <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-white/55">{s.d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ─── Studio ────────────────────────────────────────────────── */}
      <section id="studio" className="mx-auto max-w-[1520px] scroll-mt-24 px-3 pt-48 md:px-12 md:pt-64">
        <div className="mb-16 grid grid-cols-12 gap-x-6 gap-y-8 px-3 md:mb-24 md:px-0">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Try it yourself</Reveal>
          <Reveal as="h2" delay={60} className="display col-span-12 text-[clamp(2.6rem,6.4vw,6.5rem)] md:col-span-9">
            Every tile.
            <br />
            <span className="text-mute">Every fixture.</span>
            <br />
            In real 3D.
          </Reveal>
        </div>
        <Reveal>
          <StudioDemo />
        </Reveal>
        <p className="mt-6 px-3 text-[13px] text-white/40 md:px-0">
          A sample room. At your consultation, your designer builds this from your room&apos;s real measurements.
        </p>
      </section>

      {/* ─── Promises ──────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 pt-48 md:px-12 md:pt-64">
        <div className="grid grid-cols-12 gap-x-6 gap-y-16">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Our promises</Reveal>
          <div className="col-span-12 grid gap-x-10 gap-y-16 sm:grid-cols-2 md:col-span-9">
            {[
              ["You see it first", "Your room is designed in 3D from real measurements, and you approve it before anything is ordered."],
              ["A written price", "Scope, selections and price in writing before work begins. Changes are written down too."],
              ["Licensed professionals", "Construction by licensed, insured contractors. Structure, code and permits are handled by licensed pros."],
              ["One team, start to finish", "One point of contact from the first visit to the final walkthrough."],
            ].map(([t, d], i) => (
              <Reveal key={t} delay={i * 50}>
                <span className="font-mono text-[12px] text-mute">0{i + 1}</span>
                <p className="mt-5 text-[clamp(1.4rem,2.2vw,1.9rem)] tracking-[-0.03em]">{t}</p>
                <p className="mt-4 max-w-md text-[15px] leading-relaxed text-white/50">{d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Financing ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-3 pt-48 md:px-12 md:pt-64">
        <Reveal className="grid grid-cols-12 gap-6 rounded-[28px] bg-paper p-8 text-ink md:p-16">
          <div className="col-span-12 md:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Financing</p>
            <h2 className="display mt-6 text-[clamp(2.2rem,4.4vw,4rem)]">
              Pay for it
              <br />
              over time.
            </h2>
          </div>
          <div className="col-span-12 flex flex-col justify-end md:col-span-5">
            <p className="text-[16px] leading-relaxed text-black/65">
              {site.financingPartner
                ? `Financing is available through ${site.financingPartner}, subject to credit approval.`
                : "Many homeowners finance their remodel. Ask your designer about financing options at your consultation."}
            </p>
            <Link href="/financing" className="mt-6 inline-flex h-12 w-fit items-center rounded-full bg-ink px-6 text-[15px] text-white">
              About financing →
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ─── FAQ ───────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 pt-48 md:px-12 md:pt-64">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Questions</Reveal>
          <div className="col-span-12 md:col-span-9">
            <FaqList faqs={faqs} />
            <Link href="/faq" className="mt-8 inline-block border-b border-white/30 pb-1 text-[15px] hover:border-white">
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
