import type { Metadata } from "next";
import Link from "next/link";
import { Control } from "@/components/home/Control";
import { Demo } from "@/components/home/Demo";
import { Difference } from "@/components/home/Difference";
import { Final } from "@/components/home/Final";
import { Hero } from "@/components/home/Hero";
import { Models } from "@/components/home/Models";
import { Platform } from "@/components/home/Platform";
import { Problem } from "@/components/home/Problem";
import { Setup } from "@/components/home/Setup";
import { Signal } from "@/components/home/Signal";
import { Trust } from "@/components/home/Trust";
import { Pricing } from "@/components/Pricing";
import { site } from "@/config/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${site.url}/#org`, name: site.name, url: site.url, logo: `${site.url}/icon.svg`, description: site.description, sameAs: site.social.map((s) => s.href) },
    { "@type": "WebSite", name: site.name, url: site.url, publisher: { "@id": `${site.url}/#org` } },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Hero />
      <Models />
      <Problem />
      <Demo />
      <Platform />
      <Signal />
      <Setup />
      <Difference />
      <Control />
      <section id="pricing" className="pricing white">
        <div className="wrap">
          <div className="pricing-head">
            <h2>Start free. Pay when it&rsquo;s useful.</h2>
            <p>Every limit is on this page. No card to begin, no charges you didn&rsquo;t choose.</p>
          </div>
          <Pricing>
            <p className="pricing-more">
              <Link href="/pricing" className="textlink">
                Compare plans in detail
              </Link>
            </p>
          </Pricing>
        </div>
      </section>
      <Trust />
      <Final />
    </>
  );
}
