import { BookButton, CallButton } from "@/components/site/Cta";
import { site } from "@/lib/site";

const STEPS = [
  { t: "We design it", d: "A designer measures your room and designs it with you in 3D." },
  { t: "You see it", d: "Walk through the finished room and approve a written price." },
  { t: "We build it", d: "Our team comes in and builds it, through the final walkthrough." },
];

export function Hero() {
  return (
    <section className="relative">
      <div className="grid lg:min-h-[calc(100svh-150px)] lg:grid-cols-2">
        {/* Image: bleeds to the right edge on desktop, sits on top on mobile */}
        <div className="relative order-1 mt-[72px] aspect-[4/3] lg:order-2 lg:aspect-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/renders/hero-kitchen.webp"
            alt="A sample kitchen designed in our 3D studio"
            className="absolute inset-0 h-full w-full object-cover object-[62%_center]"
            fetchPriority="high"
          />
          <span className="absolute bottom-0 left-0 bg-ink px-4 py-2.5 font-mono text-[10.5px] uppercase tracking-[0.14em] text-white/80">Sample kitchen · designed in our 3D studio</span>
        </div>

        <div className="order-2 flex flex-col justify-center px-6 py-14 md:px-10 lg:order-1 lg:py-0 lg:pl-[max(2.5rem,calc((100vw-1320px)/2+2.5rem))] lg:pr-14 lg:pt-28">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-white/80">
            {site.name} — Design-build remodeling{site.serviceArea ? ` · ${site.serviceArea}` : ""}
          </p>
          <h1 className="display mt-6 text-[clamp(3rem,6.4vw,6.8rem)] leading-[0.92]">
            See it before
            <br />
            we build it.
          </h1>
          <p className="mt-8 max-w-xl text-pretty text-[18px] leading-relaxed text-white/90 md:text-[20px]">
            We&apos;re the remodeling company that designs your kitchen, bath or basement with you in 3D, then comes in and builds it.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <BookButton label="Book a free consultation" />
            <CallButton />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1320px] px-6 md:px-10">
        <ol className="grid border-y border-line-strong md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className={`py-6 md:pr-6 ${i > 0 ? "border-t border-line md:border-l md:border-t-0 md:pl-6" : ""}`}>
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-white">
                <span className="text-white/55">0{i + 1}</span>
                <span className="ml-3">{s.t}</span>
              </p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/80">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
