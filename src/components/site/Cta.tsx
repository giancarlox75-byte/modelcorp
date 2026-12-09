import Link from "next/link";
import { site, telHref } from "@/lib/site";

export function BookButton({ room, label = "Book a free consultation", className = "" }: { room?: string; label?: string; className?: string }) {
  return (
    <Link
      href={room ? `/book?room=${room}` : "/book"}
      className={`group inline-flex h-14 items-center gap-3 bg-white px-7 text-[15px] font-medium text-black transition-colors hover:bg-white/85 ${className}`}
    >
      {label}
      <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
    </Link>
  );
}

export function CallButton() {
  if (!site.phone) return null;
  return (
    <a href={telHref(site.phone)} className="inline-flex h-14 items-center border border-white/40 px-7 text-[15px] text-white transition-colors hover:border-white">
      Call {site.phone}
    </a>
  );
}

export function CtaBand({
  room,
  title = ["Let\u2019s talk about", "your home."],
  href,
  text,
  kicker = ["Free in-home consultation", "No cost · No obligation"],
}: {
  kicker?: [string, string];
  room?: string;
  title?: [string, string];
  href?: string;
  text?: string;
}) {
  return (
    <section className="mx-auto max-w-[1320px] px-6 py-28 md:px-10 md:py-40">
      <div className="bg-white px-6 py-14 text-black md:px-12 md:py-20">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-black/15 pb-4 font-mono text-[11px] uppercase tracking-[0.16em] text-black/70">
          <span>{kicker[0]}</span>
          <span>{kicker[1]}</span>
        </div>
        <div className="mt-12 grid gap-10 md:grid-cols-12 md:items-end">
          <h2 className="display text-[clamp(2.8rem,7vw,6.4rem)] leading-[0.92] md:col-span-8">
            {title[0]}
            <br />
            {title[1]}
          </h2>
          <div className="md:col-span-4">
            <p className="text-[17px] leading-relaxed text-black/75">
              {text ??
                (room
                ? "A designer visits, measures and designs the room with you in 3D. Then we coordinate the work from start to finish."
                : "We visit, learn your goals and walk you through what's possible, from remodeling to smart-home technology and efficiency upgrades.")}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={href ?? (room ? `/book?room=${room}` : "/book")} className="group inline-flex h-14 items-center gap-3 bg-black px-7 text-[15px] font-medium text-white transition-colors hover:bg-black/85">
                Schedule a Home Consultation <span className="transition-transform duration-500 group-hover:translate-x-1">→</span>
              </Link>
              {site.phone && (
                <a href={telHref(site.phone)} className="inline-flex h-14 items-center border border-black/30 px-7 text-[15px] transition-colors hover:border-black">
                  Call {site.phone}
                </a>
              )}
            </div>
          </div>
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
            <span className="mt-1 shrink-0 font-mono text-[14px] text-white/70 transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-white/80">{f.a}</p>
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
