import Link from "next/link";
import { Reveal } from "@/components/ui/Reveal";
import { HOME_ADVANTAGE, WHY } from "@/lib/brand";

/** Numbered hairline section heading used across the public site. */
export function SectionHead({ n, label, title, sub }: { n?: string; label: string; title: React.ReactNode; sub?: string }) {
  return (
    <div className="mb-12 grid gap-6 border-t border-line-strong pt-6 md:mb-16 md:grid-cols-12">
      <Reveal className="font-mono text-[12px] uppercase tracking-[0.16em] text-white md:col-span-3 md:pt-3">
        {n && <span className="mr-3 text-white/50">{n}</span>}
        <span>{label}</span>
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

/** The five differentiators. */
export function WhyGrid() {
  return (
    <div className="grid gap-px border border-line bg-line md:grid-cols-2 lg:grid-cols-6">
      {WHY.map((w, i) => (
        <Reveal key={w.t} delay={i * 50} className={`bg-ink p-7 md:p-8 ${i < 2 ? "lg:col-span-3" : "lg:col-span-2"}`}>
          <span className="font-mono text-[11px] text-white/50">0{i + 1}</span>
          <h3 className="mt-8 text-[22px] leading-tight tracking-[-0.02em] md:text-[24px]">{w.t}</h3>
          <p className="mt-3 text-[15px] leading-relaxed text-white/75">{w.d}</p>
        </Reveal>
      ))}
    </div>
  );
}

/** ModelCorp Home Advantage: the six-step experience. */
export function HomeAdvantageSteps({ cta = true }: { cta?: boolean }) {
  return (
    <div>
      <ol className="grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
        {HOME_ADVANTAGE.map((s, i) => (
          <Reveal as="li" key={s.t} delay={(i % 3) * 60} className="relative bg-ink p-7 md:p-9">
            <div className="flex items-baseline justify-between">
              <span className="display text-[56px] leading-none md:text-[68px]">0{i + 1}</span>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/55">Step {i + 1} of 6</span>
            </div>
            <h3 className="mt-8 text-[22px] leading-tight tracking-[-0.02em]">{s.t}</h3>
            <p className="mt-3 text-[15px] leading-relaxed text-white/75">{s.d}</p>
          </Reveal>
        ))}
      </ol>
      {cta && (
        <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3">
          <Link href="/book" className="inline-flex h-12 items-center bg-white px-6 text-[15px] font-medium text-black transition-colors hover:bg-white/85">
            Start with a home consultation →
          </Link>
          <Link href="/how-it-works" className="border-b border-white pb-1 text-[15px]">
            How a project works
          </Link>
        </div>
      )}
    </div>
  );
}
