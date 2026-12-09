import Link from "next/link";
import { BookButton } from "@/components/site/Cta";
import { PILLARS } from "@/lib/brand";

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
          <p className="font-mono text-[12px] uppercase tracking-[0.22em] text-white">ModelCorp</p>
          <h1 className="display mt-6 text-[clamp(2.9rem,5.6vw,6rem)] leading-[0.95]">
            Smarter Homes.
            <br />
            Better Living.
            <br />
            Lasting Value.
          </h1>
          <p className="mt-8 max-w-xl text-pretty text-[20px] leading-snug tracking-[-0.01em] text-white md:text-[23px]">
            More than remodeling. A smarter way to improve, modernize, and experience your home.
          </p>
          <p className="mt-5 max-w-xl text-pretty text-[16px] leading-relaxed text-white/80 md:text-[17px]">
            From beautifully designed renovations to intelligent home technology and modern efficiency improvements, ModelCorp brings everything together through one
            coordinated experience. We help you understand what&apos;s possible, plan with confidence, and transform the place you call home.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <BookButton label="Schedule a Home Consultation" />
            <Link href="/#services" className="inline-flex h-14 items-center border border-white/40 px-7 text-[15px] text-white transition-colors hover:border-white">
              Explore Our Services
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1320px] px-6 md:px-10">
        <ul className="grid border-y border-line-strong md:grid-cols-3">
          {PILLARS.map((s, i) => (
            <li key={s.t} className={`py-6 md:pr-6 ${i > 0 ? "border-t border-line md:border-l md:border-t-0 md:pl-6" : ""}`}>
              <p className="font-mono text-[12px] uppercase tracking-[0.14em] text-white">{s.t}</p>
              <p className="mt-2 text-[15px] leading-relaxed text-white/80">{s.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
