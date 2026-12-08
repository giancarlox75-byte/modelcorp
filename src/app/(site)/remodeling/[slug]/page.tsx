import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { BookButton, CallButton, CtaBand, FaqJsonLd, FaqList } from "@/components/site/Cta";
import { Reveal } from "@/components/ui/Reveal";
import { PROCESS, SERVICES, serviceBySlug } from "@/lib/services";
import { site } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => SERVICES.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = serviceBySlug((await params).slug);
  if (!s) return {};
  const title = `${s.eyebrow}${site.serviceArea ? ` in ${site.serviceArea}` : ""}`;
  return { title, description: s.metaDescription, alternates: { canonical: `/remodeling/${s.slug}` }, openGraph: { title, description: s.metaDescription } };
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = serviceBySlug((await params).slug);
  if (!s) notFound();
  const others = SERVICES.filter((o) => o.slug !== s.slug);
  const serviceLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    serviceType: s.eyebrow,
    name: s.eyebrow,
    description: s.metaDescription,
    provider: { "@type": "HomeAndConstructionBusiness", name: site.name, url: site.url, ...(site.phone ? { telephone: site.phone } : {}) },
    ...(site.serviceArea ? { areaServed: site.serviceArea } : {}),
    url: `${site.url}/remodeling/${s.slug}`,
  };

  return (
    <div className="overflow-x-clip">
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-48">
        <div className="grid grid-cols-12 gap-x-6">
          <p className="eyebrow col-span-12 mb-10 md:col-span-3 md:mb-0 md:pt-6">
            {s.eyebrow}
            {site.serviceArea && (
              <>
                <br />
                <span className="text-mute-2">{site.serviceArea}</span>
              </>
            )}
          </p>
          <h1 className="display col-span-12 text-[clamp(3rem,7.6vw,8rem)] md:col-span-9">
            {s.title[0]}
            <br />
            <span className="text-mute">{s.title[1]}</span>
          </h1>
        </div>
        <div className="mt-16 grid grid-cols-12 gap-x-6 gap-y-10 md:mt-24">
          <p className="col-span-12 max-w-xl text-lg leading-relaxed text-white/70 md:col-span-6 md:col-start-4">{s.intro}</p>
          <div className="col-span-12 flex flex-wrap items-start gap-3 md:col-span-3 md:justify-end">
            <BookButton room={s.room} label="Free consultation" />
            <CallButton />
          </div>
        </div>
      </section>

      {/* What we do */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="mb-14 grid grid-cols-12 gap-x-6">
          <Reveal className="eyebrow col-span-12 mb-6 md:col-span-3 md:mb-0">What we do</Reveal>
          <Reveal as="h2" delay={60} className="display col-span-12 text-[clamp(2.2rem,4.6vw,4.2rem)] md:col-span-9">
            Projects of every size.
          </Reveal>
        </div>
        <div className="grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {s.scope.map((x, i) => (
            <Reveal key={x.t} delay={i * 40} className="bg-ink p-8 md:p-10">
              <span className="font-mono text-[12px] text-mute">0{i + 1}</span>
              <h3 className="mt-8 text-[22px] tracking-[-0.025em]">{x.t}</h3>
              <p className="mt-3 text-[15px] leading-relaxed text-white/55">{x.d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Options */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="mb-14 grid grid-cols-12 gap-x-6 gap-y-6">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Your choices</Reveal>
          <div className="col-span-12 md:col-span-9">
            <Reveal as="h2" delay={60} className="display text-[clamp(2.2rem,4.6vw,4.2rem)]">
              Every option,
              <br />
              <span className="text-mute">tried in 3D first.</span>
            </Reveal>
            <p className="mt-8 max-w-xl text-[16px] leading-relaxed text-white/55">
              Some of the styles, materials and features you can choose from. Your designer helps you narrow them down and shows each one in your room before you decide.
            </p>
          </div>
        </div>
        <div className="divide-y divide-line border-y border-line">
          {s.options.map((g) => (
            <Reveal key={g.group} className="grid grid-cols-12 gap-x-6 gap-y-4 py-8">
              <h3 className="col-span-12 text-[19px] tracking-[-0.02em] md:col-span-3">{g.group}</h3>
              <ul className="col-span-12 flex flex-wrap gap-2 md:col-span-9">
                {g.items.map((it) => (
                  <li key={it} className="rounded-full border border-line-strong px-4 py-2 text-[14px] text-white/75">
                    {it}
                  </li>
                ))}
              </ul>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Planning */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="grid grid-cols-12 gap-x-6 gap-y-14">
          <Reveal className="eyebrow col-span-12 md:col-span-3">Good to know</Reveal>
          <div className="col-span-12 grid gap-x-10 gap-y-14 sm:grid-cols-3 md:col-span-9">
            {s.planning.map((p, i) => (
              <Reveal key={p.t} delay={i * 50}>
                <p className="text-[20px] tracking-[-0.025em]">{p.t}</p>
                <p className="mt-3 text-[15px] leading-relaxed text-white/55">{p.d}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Process */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <Reveal className="eyebrow col-span-12 md:col-span-3">How it works</Reveal>
          <ol className="col-span-12 grid gap-px overflow-hidden rounded-[28px] border border-line bg-line sm:grid-cols-2 md:col-span-9">
            {PROCESS.map((p, i) => (
              <li key={p.t} className="bg-ink p-8">
                <span className="font-mono text-[12px] text-mute">0{i + 1}</span>
                <p className="mt-6 text-[20px] tracking-[-0.025em]">{p.t}</p>
                <p className="mt-3 text-[14.5px] leading-relaxed text-white/50">{p.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <div className="grid grid-cols-12 gap-x-6 gap-y-10">
          <Reveal className="eyebrow col-span-12 md:col-span-3">{s.name} questions</Reveal>
          <div className="col-span-12 md:col-span-9">
            <FaqList faqs={s.faqs} />
          </div>
        </div>
      </section>

      {/* Other rooms */}
      <section className="mx-auto max-w-[1520px] px-6 pt-40 md:px-12 md:pt-56">
        <p className="eyebrow mb-8">Other rooms</p>
        <div className="flex flex-wrap gap-3">
          {others.map((o) => (
            <Link key={o.slug} href={`/remodeling/${o.slug}`} className="inline-flex h-12 items-center rounded-full border border-line-strong px-6 text-[15px] transition-colors hover:border-white">
              {o.name} →
            </Link>
          ))}
        </div>
      </section>

      <CtaBand room={s.room} />
      <FaqJsonLd faqs={s.faqs} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}
