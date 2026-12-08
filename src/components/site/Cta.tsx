import Link from "next/link";
import { site, telHref } from "@/lib/site";

export function BookButton({ room, label = "Book a free consultation", className = "" }: { room?: string; label?: string; className?: string }) {
  return (
    <Link
      href={room ? `/book?room=${room}` : "/book"}
      className={`group inline-flex h-14 items-center gap-3 rounded-full bg-white px-7 text-[15px] font-medium text-black transition-transform duration-500 ease-[var(--ease-out-expo)] hover:scale-[1.03] ${className}`}
    >
      {label}
      <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
    </Link>
  );
}

export function CallButton() {
  if (!site.phone) return null;
  return (
    <a href={telHref(site.phone)} className="inline-flex h-14 items-center rounded-full border border-line-strong px-7 text-[15px] text-white/90 transition-colors hover:border-white">
      Call {site.phone}
    </a>
  );
}

export function CtaBand({ room, title = ["See your new room", "before we build it."] }: { room?: string; title?: [string, string] }) {
  return (
    <section className="mx-auto max-w-[1320px] px-3 py-28 md:px-10 md:py-40">
      <div className="rounded-[28px] border border-line bg-ink-2/40 px-6 py-16 text-center md:py-24">
        <p className="eyebrow mb-8">Free in-home consultation</p>
        <h2 className="display text-[clamp(2.4rem,5.6vw,5rem)]">
          {title[0]}
          <br />
          <span className="text-mute">{title[1]}</span>
        </h2>
        <p className="mx-auto mt-8 max-w-lg text-[17px] leading-relaxed text-white/60">
          A designer visits, measures, and designs the room with you in 3D. No cost, no obligation.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <BookButton room={room} />
          <CallButton />
        </div>
      </div>
    </section>
  );
}

export function FaqList({ faqs }: { faqs: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {faqs.map((f) => (
        <details key={f.q} className="group py-6">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-6 text-[clamp(1.1rem,1.8vw,1.35rem)] tracking-[-0.02em]">
            {f.q}
            <span className="mt-1 shrink-0 font-mono text-[14px] text-white/40 transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/60">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** FAQ structured data; only real on-page Q&A. */
export function FaqJsonLd({ faqs }: { faqs: { q: string; a: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
