import { site } from "@/lib/site";
import { SERVICES } from "@/lib/services";

/** LocalBusiness structured data built only from configured, real details. */
export function BusinessJsonLd() {
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: site.name,
    url: site.url,
    description: "Design-build remodeling for kitchens, bathrooms, basements and living spaces, designed in 3D.",
    image: `${site.url}/opengraph-image`,
    makesOffer: SERVICES.map((s) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: s.eyebrow } })),
  };
  if (site.legalName) data.legalName = site.legalName;
  if (site.phone) data.telephone = site.phone;
  if (site.email) data.email = site.email;
  if (site.serviceArea) data.areaServed = site.serviceArea;
  if (site.address) data.address = site.address;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
