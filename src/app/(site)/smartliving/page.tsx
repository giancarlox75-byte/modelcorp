import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { SectionHead } from "@/components/site/brand";
import { ControlPanelDemo } from "@/components/site/smart/ControlPanelDemo";
import { Reveal } from "@/components/ui/Reveal";
import { LICENSED_WORK_NOTE, SMART_CATEGORIES } from "@/lib/brand";
import { packageRange } from "@/lib/modernization";
import { getPackages } from "@/lib/smartliving";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "ModelCorp SmartLiving | Smart-home technology",
  description:
    "ModelCorp SmartLiving brings lighting, climate, security, shades, water protection and energy monitoring together in one system, planned around how you live and coordinated with your remodel.",
  alternates: { canonical: "/smartliving" },
};

const SCENES = [
  { t: "Good Morning", d: "Lights rise gradually, shades open, the thermostat moves to your morning setting and the coffee maker starts, if it's a compatible appliance." },
  { t: "Away", d: "Lights turn off, doors lock, the thermostat changes to an energy-saving setting and the security system arms." },
  { t: "Movie Night", d: "Lights dim, shades close and the entertainment system turns on." },
  { t: "Good Night", d: "Doors lock, the garage door closes, lights turn off and the security system arms." },
];

const ECOSYSTEMS = ["Apple Home", "Google Home", "Amazon Alexa", "SmartThings", "Home Assistant", "Matter-certified devices"];

const PROCESS = [
  { t: "Consultation", d: "We learn how you use your home, what bothers you about it today, and the platform you already use or prefer." },
  { t: "Walkthrough", d: "We look at Wi-Fi coverage, switch boxes, the electrical panel, existing devices and where a wall control panel would make sense." },
  { t: "Written proposal", d: "Equipment, quantities, installation, programming and optional upgrades are itemized. Nothing is ordered until you approve it." },
  { t: "Installation & setup", d: "Qualified installers and, where required, licensed electricians do the work. We program your scenes and walk you through them." },
  { t: "Records & support", d: "Installed equipment, model numbers, warranties and manuals are saved to your home record in the client portal." },
];

const FAQS = [
  {
    q: "Do I have to be remodeling to get SmartLiving?",
    a: "No. SmartLiving can be a project on its own, or planned together with a remodel so wiring, switch locations and wall panels are designed in from the start.",
  },
  {
    q: "Which brands and platforms do you work with?",
    a: "We plan systems around the platform you prefer, such as Apple Home, Google Home, Amazon Alexa, SmartThings or Home Assistant, and look for Matter support where it helps. Compatibility is confirmed for each device before we recommend it, because not every device works with every platform.",
  },
  {
    q: "Can you use the devices I already have?",
    a: "Often, yes. Tell us what you have when you book. We'll check whether each device can be included and say so plainly if it can't.",
  },
  {
    q: "What do the packages cost?",
    a: "The package ranges on this page are illustrative starting points. Your price depends on the size of your home, the equipment you choose, existing wiring and installation conditions, and is confirmed in a written proposal after a walkthrough.",
  },
  {
    q: "Will a smart home lower my energy bills?",
    a: "It can help you see and manage energy use, but savings depend on your home, equipment and habits. We don't promise specific savings.",
  },
  {
    q: "Who installs electrical work like smart panels?",
    a: LICENSED_WORK_NOTE,
  },
];

export default async function SmartLivingPage() {
  const packages = await getPackages();

  return (
    <>
      <PageIntro
        eyebrow="ModelCorp SmartLiving"
        title={["A Smarter Home", "Starts Here."]}
        sub="A home that responds to how you live. ModelCorp SmartLiving brings lighting, climate, security, shades, water protection and energy monitoring together in one system you control from a wall panel, your phone or your voice."
      />

      <section className="mx-auto max-w-[1320px] px-6 pt-16 md:px-10 md:pt-24">
        <Reveal>
          <ControlPanelDemo />
        </Reveal>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/book?inquiry=smartliving" className="inline-flex h-12 items-center bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85">
            Request a SmartLiving consultation →
          </Link>
          <a href="#packages" className="inline-flex h-12 items-center border border-white/40 px-6 text-[15px] transition-colors hover:border-white">
            See packages
          </a>
        </div>
      </section>

      {/* What it means */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="01" label="What SmartLiving is" title="Technology that fits the house, not the other way around." />
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-5 text-[17px] leading-relaxed text-white/80 md:col-span-7 md:col-start-4">
            <p>
              Most smart homes happen one gadget at a time: a doorbell here, a thermostat there, five apps on your phone. SmartLiving starts with a plan.
              We decide what should be connected, where the controls should go and how everything should work together, then we coordinate the
              installation and set it up.
            </p>
            <p>
              Because we also remodel, technology can be designed into a kitchen, basement or whole-home project from day one: wiring, switch locations,
              shade pockets and a wall-mounted control panel planned before the drywall goes up.
            </p>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="02" label="What we can connect" title="Seven parts of a smarter home." />
        <div className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {SMART_CATEGORIES.map((c, i) => (
            <Reveal key={c.k} delay={(i % 3) * 40} className={`bg-ink p-7 ${c.k === "control" ? "sm:col-span-2" : ""}`}>
              <span className="font-mono text-[11px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-5 text-[21px] tracking-[-0.02em]">{c.t}</h3>
              <p className="mt-2 text-[14.5px] leading-relaxed text-white/70">{c.d}</p>
              <ul className="mt-5 space-y-1.5 text-[14px] text-white/85">
                {c.items.map((it) => (
                  <li key={it} className="flex gap-2.5">
                    <span className="mt-[9px] h-px w-3 shrink-0 bg-white/50" />
                    {it}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
          <Link href="/book?inquiry=smartliving" className="group hidden flex-col justify-between bg-white p-7 text-black lg:flex">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-black/60">Not sure where to start?</span>
            <span className="text-[24px] leading-tight tracking-[-0.02em]">
              Tell us what bothers you about your home today. We&apos;ll suggest what&apos;s worth connecting.
              <span className="mt-6 block text-[15px] transition-transform duration-300 group-hover:translate-x-1">Request a consultation →</span>
            </span>
          </Link>
        </div>
      </section>

      {/* Scenes */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n="03" label="Automation" title="One tap. The whole house responds." sub="Scenes are set up around your routines. These are examples; yours are programmed to match how you live and the equipment in your home." />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SCENES.map((s, i) => (
            <Reveal key={s.t} delay={i * 50} className="border border-line p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/60">Scene</p>
              <p className="mt-4 text-[22px] tracking-[-0.02em]">{s.t}</p>
              <p className="mt-3 text-[14.5px] leading-relaxed text-white/75">{s.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Compatibility */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-10 border-y border-line py-12 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/70">Platforms</p>
            <h2 className="display mt-5 text-[clamp(1.8rem,3vw,2.6rem)]">Built around the platform you prefer.</h2>
          </div>
          <div className="md:col-span-7">
            <ul className="flex flex-wrap gap-2">
              {ECOSYSTEMS.map((e) => (
                <li key={e} className="border border-line-strong px-4 py-2 text-[14.5px]">
                  {e}
                </li>
              ))}
            </ul>
            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/75">
              Systems are planned around the platform you already use, or the one that suits your household. We confirm compatibility device by device before
              anything is recommended, and we&apos;ll tell you plainly when something won&apos;t work together.
            </p>
            <p className="mt-3 text-[13px] text-white/55">Product and platform names are trademarks of their respective owners. ModelCorp is not affiliated with or endorsed by them.</p>
          </div>
        </div>
      </section>

      {/* Packages */}
      {packages.length > 0 && (
        <section id="packages" className="mx-auto max-w-[1320px] scroll-mt-24 px-6 pt-24 md:px-10 md:pt-32">
          <SectionHead n="04" label="Packages" title="Three ways to start." sub="Starting points, not fixed bundles. Every system is adjusted to your home and confirmed in a written proposal." />
          <div className={`grid gap-px border border-line bg-line ${packages.length >= 3 ? "lg:grid-cols-3" : packages.length === 2 ? "md:grid-cols-2" : ""}`}>
            {packages.map((p, i) => {
              const range = packageRange(p);
              const featured = i === 1 && packages.length >= 3;
              return (
                <Reveal key={p.id} delay={i * 50} className={`flex flex-col p-7 md:p-9 ${featured ? "bg-white text-black" : "bg-ink"}`}>
                  <p className={`font-mono text-[11px] uppercase tracking-[0.14em] ${featured ? "text-black/60" : "text-white/60"}`}>SmartLiving</p>
                  <h3 className="display mt-4 text-[clamp(2rem,3vw,2.6rem)]">{p.name.replace(/^SmartLiving\s+/i, "")}</h3>
                  {p.tagline && <p className={`mt-2 text-[15px] ${featured ? "text-black/70" : "text-white/75"}`}>{p.tagline}</p>}
                  {range && (
                    <p className="mt-6 text-[26px] tabular-nums tracking-[-0.02em]">
                      {range}
                      <span className={`ml-2 align-middle font-mono text-[10.5px] uppercase tracking-[0.12em] ${featured ? "text-black/55" : "text-white/55"}`}>Typical range</span>
                    </p>
                  )}
                  {p.description && <p className={`mt-4 text-[14.5px] leading-relaxed ${featured ? "text-black/75" : "text-white/75"}`}>{p.description}</p>}
                  {p.inclusions.length > 0 && (
                    <ul className={`mt-6 space-y-2 border-t pt-5 text-[14.5px] ${featured ? "border-black/15" : "border-line"}`}>
                      {p.inclusions.map((x) => (
                        <li key={x} className="flex gap-2.5">
                          <span className="mt-[2px]">✓</span>
                          {x}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.optional_upgrades.length > 0 && (
                    <p className={`mt-5 text-[13.5px] leading-relaxed ${featured ? "text-black/65" : "text-white/65"}`}>
                      Optional: {p.optional_upgrades.join(", ")}.
                    </p>
                  )}
                  {p.price_note && <p className={`mt-4 text-[12.5px] ${featured ? "text-black/55" : "text-white/55"}`}>{p.price_note}</p>}
                  <div className="mt-auto pt-8">
                    <Link
                      href={`/book?inquiry=smartliving&package=${encodeURIComponent(p.slug)}`}
                      className={`flex h-12 items-center justify-center text-[15px] font-medium transition-colors ${featured ? "bg-black text-white hover:bg-black/85" : "bg-white text-black hover:bg-white/85"}`}
                    >
                      Ask about {p.name.replace(/^SmartLiving\s+/i, "")} →
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
          <p className="mt-5 max-w-3xl text-[13px] leading-relaxed text-white/60">
            Price ranges are illustrative and include typical equipment and installation. Final pricing depends on your home, the equipment selected, existing
            wiring and installation conditions, and is confirmed in a written proposal after an assessment. Product availability varies.
          </p>
        </section>
      )}

      {/* Process */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead n={packages.length > 0 ? "05" : "04"} label="How it works" title="From first conversation to a home that just works." />
        <ol className="grid gap-px border border-line bg-line md:grid-cols-5">
          {PROCESS.map((s, i) => (
            <Reveal as="li" key={s.t} delay={i * 40} className="bg-ink p-6">
              <span className="font-mono text-[11px] text-white/50">{String(i + 1).padStart(2, "0")}</span>
              <p className="mt-6 text-[18px] tracking-[-0.02em]">{s.t}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/72">{s.d}</p>
            </Reveal>
          ))}
        </ol>
        <p className="mt-5 max-w-2xl text-[13.5px] leading-relaxed text-white/60">{LICENSED_WORK_NOTE}</p>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-[1320px] px-6 pt-24 md:px-10 md:pt-32">
        <SectionHead label="Questions" title="SmartLiving questions." />
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-9 lg:col-start-4">
            <FaqList faqs={FAQS} />
          </div>
        </div>
        <FaqJsonLd faqs={FAQS} />
      </section>

      <CtaBand
        title={["Make your home", "work for you."]}
        href="/book?inquiry=smartliving"
        text="We visit, learn how you live and recommend a system that fits your home and your budget. Remodeling at the same time? We'll plan both together."
      />
    </>
  );
}
