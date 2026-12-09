/**
 * Public business details, set per deployment in environment variables.
 * Anything not set is simply not shown: the site never invents a phone
 * number, address, license number or service area.
 * (Each variable is read by its literal name so Next.js can inline it into
 * browser code.)
 */
const v = (s: string | undefined) => {
  const t = s?.trim();
  return t ? t : null;
};

export const site = {
  name: v(process.env.NEXT_PUBLIC_BUSINESS_NAME) ?? "Model Corp.",
  legalName: v(process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME),
  phone: v(process.env.NEXT_PUBLIC_BUSINESS_PHONE),
  email: v(process.env.NEXT_PUBLIC_BUSINESS_EMAIL),
  /** Plain-language area served, e.g. "Greater Springfield and surrounding suburbs". */
  serviceArea: v(process.env.NEXT_PUBLIC_SERVICE_AREA),
  /** Street address, only if the business wants it public. */
  address: v(process.env.NEXT_PUBLIC_BUSINESS_ADDRESS),
  hours: v(process.env.NEXT_PUBLIC_BUSINESS_HOURS),
  /** Licensing/insurance statement exactly as it should appear. */
  licenseLine: v(process.env.NEXT_PUBLIC_LICENSE_LINE),
  /** Financing partner name and application link, once a partner is signed. */
  financingPartner: v(process.env.NEXT_PUBLIC_FINANCING_PARTNER),
  financingUrl: v(process.env.NEXT_PUBLIC_FINANCING_URL),
  /** Google Tag Manager container (GTM-XXXX): loads Google Ads / GA4 / Meta tags configured there. */
  gtmId: v(process.env.NEXT_PUBLIC_GTM_ID),
  url: (v(process.env.NEXT_PUBLIC_SITE_URL) ?? "http://localhost:3000").replace(/\/$/, ""),
  tagline: "Smarter Homes. Better Living. Lasting Value.",
};

export const telHref = (p: string) => `tel:${p.replace(/[^\d+]/g, "")}`;
