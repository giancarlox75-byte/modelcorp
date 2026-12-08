import Link from "next/link";
import { Hero } from "@/components/landing/Hero";
import { StudioDemo } from "@/components/landing/StudioDemo";
import { Reveal } from "@/components/ui/Reveal";
import { CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { GENERAL_FAQS, PROCESS, SERVICES } from "@/lib/services";
import { site } from "@/lib/site";
import { BusinessJsonLd } from "@/components/site/BusinessJsonLd";

const TECH = [
  { t: "3D design studio", d: "Your room is modeled in 3D from real measurements. Move the layout, swap tile and fixtures, and see every change before anything is ordered." },
  { t: "Measured, not guessed", d: "Dimensions, openings and fixture locations are captured on site, so the design, the order list and the price come from the same numbers." },
  { t: "Digital proposals", d: "Scope, selections, price and payment schedule in one clear document. Review it on any device and sign it online." },
  { t: "Your project portal", d: "Timeline, milestones, progress photos and messages with your project team, in one login. No chasing texts." },
  { t: "Written change orders", d: "If something changes, you see the price and schedule impact in writing and approve it before the work happens." },
  { t: "Payments and documents", d: "Your payment schedule, contracts, permits and warranty papers, stored with your project and always up to date." },
];

const STANDARDS = [
  ["You see it first", "Your room is designed in 3D and you approve it before anything is ordered."],
  ["A written price", "Scope, selections and price in writing before work begins. Changes are written down too."],
  ["Licensed professionals", "Construction by licensed, insured contractors. Permits and inspections are handled by licensed pros."],
  ["One team, start to finish", "One point of contact from the first visit to the final walkthrough and warranty."],
];

function SectionHead({ eyebrow, title, sub, center = false }: { eyebrow: string; title: React.ReactNode; sub?: string; center?: boolean }) {
  return (
    <div className={`mb-12 md:mb-16 ${center ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}`}>
      <Reveal className="eyebrow">{eyebrow}</Reveal>
      <Reveal as="h2" delay={50} className="display mt-5 text-[clamp(2.2rem,4.2vw,3.6rem)]">
        {title}
      </Reveal>
      {sub && (
        <Reveal as="p" delay={90} className={`mt-5 text-[17px] leading-relaxed text-white/55 ${center ? "mx-auto max-w-2xl" : "max-w-2xl"}`}>
          {sub}
        </Reveal>
      )}
    </div>
  );
}

/** A static illustration of the client portal (sample content, labelled as such). */
function PortalPreview() {
  const steps: [string, string, "done" | "now" | "next"][] = [
    ["Design approved", "3D design signed off", "done"],
    ["Demolition", "Completed", "done"],
    ["Rough-in plumbing & electrical", "Inspection scheduled", "now"],
    ["Tile & fixtures", "Upcoming", "next"],
    ["Final walkthrough", "Upcoming", "next"],
  ];
  return (
    <div className="rounded-[24px] border border-line-strong bg-ink-2 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] md:p-7">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/40">Client portal · sample</p>
          <p className="mt-1.5 text-[18px] tracking-[-0.02em]">Primary bathroom remodel</p>
        </div>
        <span className="rounded-full border border-line-strong px-3 py-1 text-[12px] text-white/70">In progress</span>
      </div>
      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full w-[45%] rounded-full bg-white" />
      </div>
      <ol className="mt-6 space-y-0">
        {steps.map(([t, d, s], i) => (
          <li key={t} className="relative flex gap-4 pb-5 last:pb-0">
            {i < steps.length - 1 && <span className="absolute left-[7px] top-5 h-full w-px bg-white/12" />}
            <span className={`relative mt-1 grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full border ${s === "done" ? "border-white bg-white" : s === "now" ? "border-white" : "border-white/25"}`}>
              {s === "now" && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
            </span>
            <div className="min-w-0">
              <p className={`text-[14px] ${s === "next" ? "text-white/45" : "text-white"}`}>{t}</p>
              <p className="text-[12.5px] text-white/40">{d}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-6 grid grid-cols-3 gap-2 border-t border-line pt-5 text-center">
        {[
          ["Photos", "Progress updates"],
          ["Messages", "Your project team"],
          ["Documents", "Contract & permits"],
        ].map(([a, b]) => (
          <div key={a} className="rounded-xl bg-white/[0.04] px-2 py-3">
            <p className="text-[13px]">{a}</p>
            <p className="mt-0.5 text-[11px] text-white/40">{b}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const faqs = GENERAL_FAQS.slice(0, 5);
  return (
    <div className="relative overflow-x-clip">
      <Hero />

      {/* ─── What we do ───────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead eyebrow="What we do" title={<>Design-build remodeling,<br /><span className="text-mute">one team from idea to keys.</span></>} sub="We handle the design, the selections, the price and the build, so you deal with one company instead of coordinating a designer, a showroom and a crew." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s, i) => (
            <Reveal key={s.slug} delay={i * 50}>
              <Link href={`/remodeling/${s.slug}`} className="group flex h-full flex-col rounded-[22px] border border-line bg-ink-2/40 p-6 transition-colors hover:border-white/30 hover:bg-white/[0.03]">
                <span className="font-mono text-[11px] text-mute">0{i + 1}</span>
                <h3 className="mt-8 text-[24px] leading-tight tracking-[-0.03em]">{s.name}</h3>
                <p className="mt-3 text-[14px] leading-relaxed text-white/55">{s.intro}</p>
                <span className="mt-auto inline-flex items-center gap-2 pt-8 text-[14px] text-white/80">
                  Learn more <span className="transition-transform duration-300 group-hover:translate-x-1">→</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── How we do it ─────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead eyebrow="How we do it" title={<>Four steps.<br /><span className="text-mute">No surprises.</span></>} />
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {PROCESS.map((s, i) => (
            <Reveal as="li" key={s.t} delay={i * 60} className="relative rounded-[22px] border border-line p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-white font-mono text-[12px] text-black">0{i + 1}</span>
                {i < PROCESS.length - 1 && <span className="hidden h-px flex-1 bg-gradient-to-r from-white/25 to-transparent lg:block" />}
              </div>
              <h3 className="mt-6 text-[20px] tracking-[-0.02em]">{s.t}</h3>
              <p className="mt-3 text-[14px] leading-relaxed text-white/55">{s.d}</p>
            </Reveal>
          ))}
        </ol>
        <Link href="/how-it-works" className="mt-8 inline-block border-b border-white/30 pb-1 text-[15px] hover:border-white">
          The full process →
        </Link>
      </section>

      {/* ─── Technology ───────────────────────────────────────────── */}
      <section id="technology" className="mx-auto max-w-[1320px] scroll-mt-24 px-6 pt-28 md:px-10 md:pt-40">
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <SectionHead eyebrow="Built on technology" title={<>Modern tools,<br /><span className="text-mute">clear answers.</span></>} sub="We run every project on our own design and project-management platform. It's how we show you the finished room up front, keep the price honest, and keep you informed until the last tile is set." />
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {TECH.map((f, i) => (
                <Reveal key={f.t} delay={i * 40}>
                  <div className="flex items-center gap-3">
                    <span className="h-px w-5 bg-white/50" />
                    <p className="text-[16.5px] tracking-[-0.01em]">{f.t}</p>
                  </div>
                  <p className="mt-2.5 text-[14px] leading-relaxed text-white/50">{f.d}</p>
                </Reveal>
              ))}
            </div>
          </div>
          <Reveal delay={80} className="lg:col-span-5 lg:pt-24">
            <PortalPreview />
          </Reveal>
        </div>
      </section>

      {/* ─── Studio ───────────────────────────────────────────────── */}
      <section id="studio" className="mx-auto max-w-[1320px] scroll-mt-24 px-3 pt-28 md:px-10 md:pt-40">
        <div className="px-3 md:px-0">
          <SectionHead eyebrow="Try the design studio" title={<>Every tile. Every fixture.<br /><span className="text-mute">Change it and see it.</span></>} sub="This is a sample bathroom in the same studio we use at your consultation. Select a fixture to move it, change the finishes, and watch the planning estimate update." />
        </div>
        <Reveal>
          <StudioDemo />
        </Reveal>
        <p className="mt-4 px-3 text-[13px] text-white/40 md:px-0">Sample room and planning estimate. Your final price comes in a written proposal after we measure your home.</p>
      </section>

      {/* ─── Standards ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead eyebrow="Our standards" title={<>What you can<br /><span className="text-mute">count on.</span></>} />
        <div className="grid gap-px overflow-hidden rounded-[22px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STANDARDS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="bg-ink p-6 md:p-7">
              <span className="font-mono text-[11px] text-mute">0{i + 1}</span>
              <p className="mt-6 text-[19px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/50">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── Financing ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-3 pt-28 md:px-10 md:pt-40">
        <Reveal className="grid gap-6 rounded-[24px] bg-paper p-8 text-ink md:grid-cols-12 md:p-12">
          <div className="md:col-span-7">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Financing</p>
            <h2 className="display mt-5 text-[clamp(2rem,3.6vw,3.2rem)]">Pay for it over time.</h2>
          </div>
          <div className="flex flex-col justify-end md:col-span-5">
            <p className="text-[16px] leading-relaxed text-black/65">
              {site.financingPartner ? `Financing is available through ${site.financingPartner}, subject to credit approval.` : "Many homeowners finance their remodel. Ask your designer about financing options at your consultation."}
            </p>
            <Link href="/financing" className="mt-6 inline-flex h-12 w-fit items-center rounded-full bg-ink px-6 text-[15px] text-white">
              About financing →
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ─── FAQ ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SectionHead eyebrow="Questions" title={<>Good questions<br /><span className="text-mute">to ask.</span></>} />
          </div>
          <div className="lg:col-span-8">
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
