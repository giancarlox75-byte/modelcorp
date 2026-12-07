import Link from "next/link";
import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { StudioDemo } from "@/components/landing/StudioDemo";
import { EstimatorDemo } from "@/components/landing/EstimatorDemo";
import { PromptTicker } from "@/components/landing/PromptTicker";
import { FloorPlan } from "@/components/plans/FloorPlan";
import { Reveal } from "@/components/ui/Reveal";
import { Wordmark } from "@/components/ui/Wordmark";
import { starterBathroom } from "@/lib/design/presets";

const STEPS = [
  {
    n: "01",
    t: "Photograph",
    d: "Upload a few photos of the room as it is today, plus anything that inspires you. Add rough measurements if you have them.",
  },
  {
    n: "02",
    t: "Understand",
    d: "AI vision reads the room: walls, floor, windows, fixtures, existing materials. It tells you what it saw, and asks for the measurements it can’t see.",
  },
  {
    n: "03",
    t: "Redesign",
    d: "Describe the change in plain words. Edit one area of the photo or the whole room, keeping the camera angle, windows and doors where they are.",
  },
  {
    n: "04",
    t: "Build in 3D",
    d: "Open the design in the studio. Orbit, walk through, move the vanity, swap the tub, change every tile and finish. Undo anything.",
  },
  {
    n: "05",
    t: "Document & hire",
    d: "Approve a version. Get floor plans, elevations, a material schedule and a line-item estimate, then request quotes from verified contractors.",
  },
];

const ROOMS = ["Bathrooms", "Kitchens", "Living rooms", "Bedrooms", "Basements"];

export default function Landing() {
  const plan = starterBathroom();

  return (
    <main className="relative overflow-x-clip">
      <Nav />
      <Hero />

      {/* ─── Rooms marquee ─────────────────────────────────────────── */}
      <section className="mt-28 border-y border-line py-7 md:mt-40">
        <div className="flex overflow-hidden">
          <div className="marquee flex shrink-0 gap-16 pr-16 text-[clamp(1.5rem,3vw,2.5rem)] tracking-[-0.03em] text-white/30">
            {[...ROOMS, ...ROOMS, ...ROOMS, ...ROOMS].map((r, i) => (
              <span key={i} className="flex items-center gap-16 whitespace-nowrap">
                {r} <span className="text-white/15">/</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ─── Manifesto ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 py-40 md:px-12 md:py-64">
        <div className="grid grid-cols-12 gap-x-6">
          <Reveal className="eyebrow col-span-12 mb-10 md:col-span-3">The problem</Reveal>
          <Reveal as="p" delay={80} className="col-span-12 text-[clamp(1.9rem,4.2vw,4rem)] leading-[1.08] tracking-[-0.035em] md:col-span-9">
            A remodel is one of the biggest purchases most people make{" "}
            <span className="text-mute">without ever seeing it first.</span> Mood boards, guesswork and a number on a
            napkin. We think you should walk through the room before anyone picks up a hammer.
          </Reveal>
        </div>
      </section>

      {/* ─── Process ───────────────────────────────────────────────── */}
      <section id="platform" className="mx-auto max-w-[1520px] scroll-mt-24 px-6 md:px-12">
        <div className="grid grid-cols-12 gap-x-6">
          <div className="col-span-12 mb-16 md:col-span-4 md:mb-0">
            <div className="md:sticky md:top-36">
              <Reveal className="eyebrow mb-8">How it works</Reveal>
              <Reveal as="h2" delay={60} className="display text-[clamp(2.6rem,5vw,4.75rem)]">
                From photo
                <br />
                to plans.
              </Reveal>
            </div>
          </div>
          <ol className="col-span-12 md:col-span-7 md:col-start-6">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} delay={i * 40} className="group grid grid-cols-7 gap-x-6 border-t border-line py-12 last:border-b md:py-16">
                <span className="col-span-1 pt-2 font-mono text-[12px] text-mute">{s.n}</span>
                <div className="col-span-6">
                  <h3 className="text-[clamp(1.75rem,3vw,2.6rem)] tracking-[-0.03em] transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:translate-x-2">
                    {s.t}
                  </h3>
                  <p className="mt-5 max-w-lg text-[16px] leading-relaxed text-white/55">{s.d}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      {/* ─── Studio ────────────────────────────────────────────────── */}
      <section id="studio" className="mx-auto max-w-[1520px] scroll-mt-24 px-3 pt-48 md:px-12 md:pt-72">
        <div className="mb-16 grid grid-cols-12 gap-x-6 gap-y-8 px-3 md:mb-24 md:px-0">
          <Reveal className="eyebrow col-span-12 md:col-span-3">The studio</Reveal>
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
        <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-[24px] border border-line bg-line md:grid-cols-4">
          {[
            ["Orbit & walk", "Rotate, zoom and step into the room at eye level."],
            ["Parametric fixtures", "Vanities, showers, tubs, toilets, lighting, sized within real constraints."],
            ["Real materials", "Tile, stone, wood and finishes mapped at true scale."],
            ["Versions", "Save directions side by side. Undo anything."],
          ].map(([t, d]) => (
            <div key={t} className="bg-ink p-6 md:p-8">
              <p className="text-[17px] tracking-tight">{t}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/45">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ─── AI assistant ──────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 pt-48 md:px-12 md:pt-72">
        <div className="grid grid-cols-12 gap-x-6 gap-y-16">
          <div className="col-span-12 md:col-span-4">
            <Reveal className="eyebrow mb-8">Design assistant</Reveal>
            <Reveal as="h2" delay={60} className="display text-[clamp(2.4rem,4.6vw,4.25rem)]">
              Say it.
              <br />
              <span className="text-mute">See it.</span>
            </Reveal>
          </div>
          <div className="col-span-12 md:col-span-8">
            <Reveal className="rounded-[24px] border border-line p-8 md:p-14">
              <PromptTicker />
            </Reveal>
            <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2">
              {[
                ["Knows your room", "Works from your photos, measurements, budget and what’s already there."],
                ["Explains every idea", "What changes, why, the material cost, the labor involved, and whether plumbing or electrical is affected."],
                ["You decide", "Accept or reject each recommendation on its own. Ask for three directions and compare them."],
                ["Stays in its lane", "It never makes structural or building-code claims. Those belong to licensed professionals."],
              ].map(([t, d], i) => (
                <Reveal key={t} delay={i * 50} className="border-t border-line pt-6">
                  <p className="text-[18px] tracking-tight">{t}</p>
                  <p className="mt-3 text-[15px] leading-relaxed text-white/50">{d}</p>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Documents ─────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-3 pt-48 md:px-12 md:pt-72">
        <div className="grid grid-cols-12 gap-x-6 gap-y-14 overflow-hidden rounded-[28px] bg-paper p-6 text-ink md:p-14 lg:p-20">
          <div className="col-span-12 lg:col-span-5">
            <Reveal className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/50">Project package</Reveal>
            <Reveal as="h2" delay={60} className="display mt-8 text-[clamp(2.4rem,4.6vw,4.25rem)]">
              A plan,
              <br />
              not a picture.
            </Reveal>
            <ul className="mt-14 divide-y divide-black/10 border-y border-black/10 text-[15px]">
              {[
                "Existing & proposed floor plans",
                "Wall elevations & fixture placement",
                "Tile and flooring quantities",
                "Material & fixture schedules",
                "Scope, labor and material estimate",
                "Before & after visualizations",
              ].map((x) => (
                <li key={x} className="flex items-center justify-between py-4">
                  {x}
                  <span className="font-mono text-[11px] text-black/40">PDF</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 text-[13px] leading-relaxed text-black/50">
              Every measurement is tagged as verified, entered by hand, or estimated. Preliminary design documents are
              clearly separated from contractor-verified construction and permit documents. CAD exports (DXF, IFC) are on
              the roadmap.
            </p>
          </div>
          <Reveal delay={120} className="col-span-12 lg:col-span-6 lg:col-start-7">
            <div className="relative rounded-[20px] border border-black/10 bg-white p-4 md:p-8" style={{ ["--plan-bg" as string]: "#ffffff" }}>
              <div className="mb-4 flex justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-black/45">
                <span>A-101 · Proposed plan</span>
                <span>Preliminary</span>
              </div>
              <FloorPlan scene={plan} className="w-full text-black" />
              <div className="mt-4 grid grid-cols-3 border-t border-black/10 pt-4 font-mono text-[10px] uppercase tracking-[0.1em] text-black/45">
                <span>Scale 1:30</span>
                <span className="text-center">Dims: manual</span>
                <span className="text-right">Rev. A</span>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ─── Estimator ─────────────────────────────────────────────── */}
      <section id="estimates" className="mx-auto max-w-[1520px] scroll-mt-24 px-6 pt-48 md:px-12 md:pt-72">
        <div className="mb-20 grid grid-cols-12 gap-x-6 gap-y-8 md:mb-28">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Estimates</Reveal>
          <Reveal as="h2" delay={60} className="display col-span-12 text-[clamp(2.4rem,5.4vw,5.25rem)] md:col-span-9">
            Watch every choice
            <br />
            <span className="text-mute">move the number.</span>
          </Reveal>
        </div>
        <Reveal>
          <EstimatorDemo />
        </Reveal>
      </section>

      {/* ─── Audiences ─────────────────────────────────────────────── */}
      <section id="professionals" className="mx-auto max-w-[1520px] scroll-mt-24 px-6 pt-48 md:px-12 md:pt-72">
        <div className="mb-20 grid grid-cols-12 gap-x-6 md:mb-28">
          <Reveal className="eyebrow col-span-12 mb-8 md:col-span-3 md:mb-0">Who it&rsquo;s for</Reveal>
          <Reveal as="h2" delay={60} className="display col-span-12 text-[clamp(2.4rem,5.4vw,5.25rem)] md:col-span-9">
            One platform,
            <br />
            three ways in.
          </Reveal>
        </div>
        <div className="grid gap-px overflow-hidden rounded-[28px] border border-line bg-line lg:grid-cols-3">
          {[
            {
              k: "Homeowners",
              h: "Design it yourself.",
              d: "Create a project, upload your photos and explore ideas at your own pace. Invite family to weigh in, approve a final design and request a full remodeling proposal.",
              items: ["AI redesign from your photos", "3D studio", "Saved & compared versions", "Remodeling proposal"],
              cta: { l: "Start a project", href: "/signup" },
            },
            {
              k: "In-home design",
              h: "Or we come to you.",
              d: "In select regions, a design consultant visits your home, photographs and measures the room, and designs it with you live on an iPad. Then we coordinate the build.",
              items: ["On-site measurements", "Live design session", "Written proposal", "Managed project"],
              cta: { l: "Request a consultation", href: "/signup?intent=consultation" },
            },
            {
              k: "Contractors",
              h: "Leads that arrive ready.",
              d: "Receive projects with photos, an approved 3D design and a preliminary material list. Verify measurements, submit your quote and get paid through the platform.",
              items: ["Verified profiles", "Qualified project leads", "Quotes & messaging", "Payments & scheduling"],
              cta: { l: "Apply as a contractor", href: "/signup?role=contractor" },
            },
          ].map((c, i) => (
            <Reveal key={c.k} delay={i * 70} className="flex flex-col bg-ink p-8 md:p-12">
              <span className="eyebrow">{c.k}</span>
              <h3 className="mt-14 text-[clamp(1.75rem,2.6vw,2.4rem)] leading-[1.05] tracking-[-0.035em]">{c.h}</h3>
              <p className="mt-6 text-[15px] leading-relaxed text-white/55">{c.d}</p>
              <ul className="mt-10 space-y-3 text-[14px] text-white/75">
                {c.items.map((x) => (
                  <li key={x} className="flex items-center gap-3">
                    <span className="h-px w-4 bg-white/40" />
                    {x}
                  </li>
                ))}
              </ul>
              <Link href={c.cta.href} className="group mt-14 inline-flex items-center gap-2 pt-2 text-[15px] md:mt-auto">
                <span className="border-b border-white/30 pb-1 transition-colors group-hover:border-white">{c.cta.l}</span>
                <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ─── Principles ────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 pt-48 md:px-12 md:pt-72">
        <div className="grid grid-cols-12 gap-x-6 gap-y-16">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Principles</Reveal>
          <div className="col-span-12 grid gap-x-10 gap-y-16 sm:grid-cols-2 md:col-span-9">
            {[
              ["Honest numbers", "Estimates show their math, line by line, and say “preliminary” until a contractor verifies them."],
              ["Traceable measurements", "Each dimension knows where it came from: measured on site, entered by you, or estimated."],
              ["Real products only", "The catalog lists products from real suppliers with real data. Nothing invented to fill a grid."],
              ["Professionals for the hard parts", "We design and coordinate. Structure, code and permits stay with licensed pros."],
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

      {/* ─── CTA ───────────────────────────────────────────────────── */}
      <section className="mx-auto max-w-[1520px] px-6 py-48 md:px-12 md:py-72">
        <Reveal className="text-center">
          <p className="eyebrow mb-10">Begin</p>
          <h2 className="display text-[clamp(3rem,10vw,10rem)]">
            Start with
            <br />
            one photo.
          </h2>
          <div className="mt-16 flex flex-wrap justify-center gap-3">
            <Link href="/signup" className="inline-flex h-14 items-center rounded-full bg-white px-8 text-[15px] font-medium text-black transition-transform hover:scale-[1.03]">
              Create your free account
            </Link>
            <Link href="/signup?intent=consultation" className="inline-flex h-14 items-center rounded-full border border-line-strong px-8 text-[15px] transition-colors hover:border-white">
              Book an in-home consultation
            </Link>
          </div>
        </Reveal>
      </section>

      {/* ─── Footer ────────────────────────────────────────────────── */}
      <footer className="border-t border-line">
        <div className="mx-auto max-w-[1520px] px-6 pb-10 pt-20 md:px-12">
          <div className="grid grid-cols-2 gap-10 text-[14px] md:grid-cols-12">
            <div className="col-span-2 md:col-span-4">
              <p className="max-w-xs text-white/50">AI-powered design-build remodeling. See it before we build it.</p>
            </div>
            {[
              ["Platform", [["Studio", "#studio"], ["Estimates", "#estimates"], ["How it works", "#platform"]]],
              ["Company", [["In-home design", "/signup?intent=consultation"], ["Contractors", "/signup?role=contractor"]]],
              ["Account", [["Sign in", "/login"], ["Create account", "/signup"]]],
            ].map(([h, links]) => (
              <div key={h as string} className="md:col-span-2">
                <p className="eyebrow mb-5">{h as string}</p>
                <ul className="space-y-3 text-white/70">
                  {(links as string[][]).map(([l, href]) => (
                    <li key={l}>
                      <Link href={href} className="transition-colors hover:text-white">
                        {l}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <Wordmark className="mt-32 block select-none text-[clamp(4rem,18.5vw,19.5rem)] tracking-[-0.07em] text-white" />
          <div className="mt-8 flex flex-wrap justify-between gap-4 border-t border-line pt-8 font-mono text-[11px] uppercase tracking-[0.12em] text-white/35">
            <span>© {new Date().getFullYear()} modelcorp</span>
            <span>Designs and estimates are preliminary until verified by a licensed contractor.</span>
          </div>
        </div>
      </footer>
    </main>
  );
}
