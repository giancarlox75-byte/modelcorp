import type { Metadata } from "next";
import { PageIntro } from "@/components/site/PageIntro";
import { CtaBand } from "@/components/site/Cta";
import { Reveal } from "@/components/ui/Reveal";

export const metadata: Metadata = {
  title: "How it works",
  description: "From a free in-home consultation to a 3D design, a written proposal and a finished room. Here's how a remodel works with us.",
  alternates: { canonical: "/how-it-works" },
};

const STEPS = [
  {
    t: "Book a free consultation",
    d: "Tell us about your project online or by phone. We call to learn a little more and set a time for a designer to visit.",
    items: ["No cost, no obligation", "We confirm your project is a fit before the visit"],
  },
  {
    t: "The in-home visit",
    d: "Your designer measures and photographs the room, notes what's there today, and learns how you use the space, what you want to change and what budget you have in mind.",
    items: ["Room measurements", "Photos of the existing space", "Your wish list and priorities", "Budget range, and financing interest if any"],
  },
  {
    t: "Design it in 3D, together",
    d: "Your designer builds the room in 3D from its real measurements. Together you try layouts, cabinets, tile, fixtures and finishes, and watch a planning estimate update as you make choices.",
    items: ["Walk through the room in 3D", "Compare saved versions side by side", "See how choices affect cost"],
  },
  {
    t: "Your written proposal",
    d: "We confirm measurements and scope, select products, and send a written proposal with the scope of work, selections and price. Nothing is ordered until you approve and sign.",
    items: ["Scope of work", "Product and finish selections", "Price and payment schedule", "Permits that apply"],
  },
  {
    t: "Construction",
    d: "Licensed, insured contractors do the work. Your project team coordinates scheduling, deliveries and inspections and keeps you updated from demolition to the final walkthrough.",
    items: ["Licensed professionals for structural, electrical and plumbing work", "Permits and inspections where required", "Final walkthrough together"],
  },
];

export default function HowItWorks() {
  return (
    <div className="overflow-x-clip">
      <PageIntro eyebrow="How it works" title={["From first visit", "to finished room."]} sub="A clear process, so you always know what happens next and what it costs." />
      <section className="mx-auto max-w-[1520px] px-6 pt-32 md:px-12">
        <ol className="border-t border-line">
          {STEPS.map((s, i) => (
            <Reveal as="li" key={s.t} className="grid grid-cols-12 gap-x-6 gap-y-6 border-b border-line py-14">
              <span className="col-span-12 font-mono text-[12px] text-white/75 md:col-span-3">Step 0{i + 1}</span>
              <div className="col-span-12 md:col-span-5">
                <h2 className="text-[clamp(1.8rem,3vw,2.6rem)] tracking-[-0.03em]">{s.t}</h2>
                <p className="mt-5 text-[16px] leading-relaxed text-white/80">{s.d}</p>
              </div>
              <ul className="col-span-12 space-y-3 text-[14.5px] text-white/70 md:col-span-4">
                {s.items.map((x) => (
                  <li key={x} className="flex gap-3">
                    <span className="mt-2.5 h-px w-4 shrink-0 bg-white/40" />
                    {x}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </ol>
      </section>
      <CtaBand />
    </div>
  );
}
