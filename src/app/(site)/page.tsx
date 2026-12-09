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

function SectionHead({ n, label, title, sub }: { n: string; label: string; title: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-12 grid gap-6 border-t border-line-strong pt-6 md:mb-16 md:grid-cols-12">
      <Reveal className="font-mono text-[12px] uppercase tracking-[0.16em] text-white md:col-span-3 md:pt-3">
        <span className="text-white/50">{n}</span>
        <span className="ml-3">{label}</span>
      </Reveal>
      <div className="md:col-span-9">
        <Reveal as="h2" delay={50} className="display text-[clamp(2.3rem,4.8vw,4.4rem)]">
          {title}
        </Reveal>
        {sub && (
          <Reveal as="p" delay={90} className="mt-6 max-w-2xl text-[17px] leading-relaxed text-white/80 md:text-[18px]">
            {sub}
          </Reveal>
        )}
      </div>
    </div>
  );
}

const RENDERS: Record<string, string> = {
  kitchens: "/renders/kitchen.webp",
  bathrooms: "/renders/bathroom.webp",
  basements: "/renders/basement.webp",
  "living-spaces": "/renders/living-room.webp",
};

const DESIGN = ["A designer measures and photographs your room", "Your new room drawn in 3D from those measurements", "Layout, cabinets, tile and fixtures chosen together", "A written price before anything is ordered"];
const BUILD = ["Our project manager runs the schedule and the job site", "Licensed, insured trades for plumbing, electrical and structural work", "Permits and inspections where they're required", "Photo updates in your portal, then a final walkthrough"];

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
    <div className="border border-line-strong bg-ink-2 p-5 shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)] md:p-7">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/70">Client portal · sample</p>
          <p className="mt-1.5 text-[18px] tracking-[-0.02em]">Primary bathroom remodel</p>
        </div>
        <span className="border border-line-strong px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-white">In progress</span>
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
              <p className={`text-[14px] ${s === "next" ? "text-white/55" : "text-white"}`}>{t}</p>
              <p className="text-[12.5px] text-white/60">{d}</p>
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
          <div key={a} className="bg-white/[0.05] px-2 py-3">
            <p className="text-[13px]">{a}</p>
            <p className="mt-0.5 text-[11px] text-white/60">{b}</p>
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
        <SectionHead
          n="01"
          label="What we do"
          title="We design it. Then we build it."
          sub="Design and construction under one roof, so the room you approve on screen is the room our team builds in your home. No handing drawings to a stranger, no coordinating a designer, a showroom and a crew yourself."
        />
        <div className="grid gap-x-6 gap-y-12 md:grid-cols-2">
          {SERVICES.map((s, i) => (
            <Reveal key={s.slug} delay={(i % 2) * 60}>
              <Link href={`/remodeling/${s.slug}`} className="group block">
                <div className="relative overflow-hidden bg-[#e9e9e7]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={RENDERS[s.slug]}
                    alt={`${s.name}: a sample room from our 3D design studio`}
                    loading="lazy"
                    className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:scale-[1.04]"
                  />
                  <span className="absolute left-0 top-0 bg-black px-3 py-2 font-mono text-[11px] uppercase tracking-[0.14em] text-white">0{i + 1}</span>
                </div>
                <div className="mt-5 flex items-baseline justify-between gap-6 border-b border-line pb-5">
                  <h3 className="text-[28px] leading-tight tracking-[-0.03em] md:text-[32px]">{s.name}</h3>
                  <span className="font-mono text-[12px] uppercase tracking-[0.14em] text-white transition-transform duration-300 group-hover:translate-x-1">View →</span>
                </div>
                <p className="mt-4 max-w-xl text-[15.5px] leading-relaxed text-white/80">{s.intro}</p>
              </Link>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Images: sample rooms from our 3D design studio</p>
      </section>

      {/* ─── Design + Build ───────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="02" label="Design + build" title="More than a design service." sub="Plenty of companies will draw you a room. We're the ones who show up and build it, and we stay responsible for it until the final walkthrough." />
        <div className="grid border border-line-strong md:grid-cols-2">
          {[
            { t: "Design", sub: "In your home and in 3D", items: DESIGN },
            { t: "Build", sub: "By our team, start to finish", items: BUILD },
          ].map((col, ci) => (
            <Reveal key={col.t} delay={ci * 60} className={`p-7 md:p-10 ${ci === 1 ? "border-t border-line-strong bg-white text-black md:border-l md:border-t-0" : ""}`}>
              <div className="flex items-baseline justify-between">
                <h3 className="display text-[clamp(2.4rem,4vw,3.6rem)]">{col.t}</h3>
                <span className={`font-mono text-[11px] uppercase tracking-[0.14em] ${ci === 1 ? "text-black/60" : "text-white/70"}`}>{col.sub}</span>
              </div>
              <ul className="mt-10">
                {col.items.map((it, i) => (
                  <li key={it} className={`flex gap-5 border-t py-4 text-[16px] ${ci === 1 ? "border-black/15" : "border-line"}`}>
                    <span className={`font-mono text-[12px] ${ci === 1 ? "text-black/50" : "text-white/50"} pt-1`}>0{i + 1}</span>
                    {it}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── How it works ─────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="03" label="How it works" title="Four steps. No surprises." />
        <ol className="border-b border-line">
          {PROCESS.map((s, i) => (
            <Reveal as="li" key={s.t} delay={i * 50} className="grid gap-3 border-t border-line py-8 md:grid-cols-12 md:gap-6 md:py-10">
              <span className="display text-[44px] leading-none md:col-span-3 md:text-[64px]">0{i + 1}</span>
              <h3 className="text-[24px] leading-tight tracking-[-0.02em] md:col-span-4 md:text-[28px]">{s.t}</h3>
              <p className="max-w-xl text-[16px] leading-relaxed text-white/80 md:col-span-5">{s.d}</p>
            </Reveal>
          ))}
        </ol>
        <Link href="/how-it-works" className="mt-8 inline-block border-b border-white pb-1 text-[15px]">
          The full process →
        </Link>
      </section>

      {/* ─── Technology ───────────────────────────────────────────── */}
      <section id="technology" className="mx-auto max-w-[1320px] scroll-mt-24 px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead
          n="04"
          label="Technology"
          title="Run on our own platform."
          sub="Every project runs on the design and project-management software we built. It's how we show you the finished room up front, keep the price honest, and keep you informed until the last tile is set."
        />
        <div className="grid items-start gap-12 lg:grid-cols-12">
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:col-span-7">
            {TECH.map((f, i) => (
              <Reveal key={f.t} delay={i * 40} className="bg-ink p-6">
                <p className="font-mono text-[11px] text-white/50">0{i + 1}</p>
                <p className="mt-4 text-[18px] tracking-[-0.01em]">{f.t}</p>
                <p className="mt-2.5 text-[14.5px] leading-relaxed text-white/75">{f.d}</p>
              </Reveal>
            ))}
          </div>
          <Reveal delay={80} className="lg:col-span-5">
            <PortalPreview />
          </Reveal>
        </div>
      </section>

      {/* ─── Studio ───────────────────────────────────────────────── */}
      <section id="studio" className="mx-auto max-w-[1320px] scroll-mt-24 px-3 pt-28 md:px-10 md:pt-40">
        <div className="px-3 md:px-0">
          <SectionHead n="05" label="Try the studio" title="Change it. See it. Instantly." sub="A sample bathroom in the same studio we use at your consultation. Select a fixture to move it, change the finishes, and watch the planning estimate update." />
        </div>
        <Reveal>
          <StudioDemo />
        </Reveal>
        <p className="mt-4 px-3 font-mono text-[11px] uppercase tracking-[0.12em] text-white/60 md:px-0">Sample room and planning estimate. Your final price comes in a written proposal after we measure your home.</p>
      </section>

      {/* ─── Standards ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="06" label="Our standards" title="What you can count on." />
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
          {STANDARDS.map(([t, d], i) => (
            <Reveal key={t} delay={i * 50} className="bg-ink p-6 md:p-7">
              <span className="font-mono text-[11px] text-white/50">0{i + 1}</span>
              <p className="mt-6 text-[20px] tracking-[-0.02em]">{t}</p>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/75">{d}</p>
            </Reveal>
          ))}
        </div>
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
              {site.financingPartner ? `Financing is available through ${site.financingPartner}, subject to credit approval.` : "Many homeowners finance their remodel. Ask your designer about financing options at your consultation."}
            </p>
            <Link href="/financing" className="mt-6 inline-flex h-12 w-fit items-center bg-ink px-6 text-[15px] text-white">
              About financing →
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ─── FAQ ──────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1320px] px-6 pt-28 md:px-10 md:pt-40">
        <SectionHead n="07" label="Questions" title="Good questions to ask." />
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
