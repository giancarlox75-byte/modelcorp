export const site = {
  name: "ModelCorp",
  title: "ModelCorp: say what you want done",
  description:
    "One AI chat that researches, plans and does the work you approve, with your customers, invoices, website and apps in the same place. Start free.",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(/\/$/, ""),
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || "",
  gtmId: process.env.NEXT_PUBLIC_GTM_ID || "",
  social: [
    { label: "X", href: process.env.NEXT_PUBLIC_SOCIAL_X || "" },
    { label: "LinkedIn", href: process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN || "" },
    { label: "YouTube", href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE || "" },
  ].filter((s) => s.href),
};

/** True when a Supabase project is connected, so sign-up and sign-in really work. */
export const accountsOpen = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export type Testimonial = { quote: string; name: string; role: string };

/** Real, attributable customer quotes only. The section shows an honest placeholder while this is empty. */
export const testimonials: Testimonial[] = [];
