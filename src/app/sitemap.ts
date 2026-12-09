import type { MetadataRoute } from "next";
import { SERVICES } from "@/lib/services";
import { site } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ["", "/book", "/how-it-works", "/about", "/smartliving", "/energy", "/assessment", "/financing", "/faq", "/contractors", "/privacy", "/terms", ...SERVICES.map((s) => `/remodeling/${s.slug}`)];
  return paths.map((p) => ({ url: `${site.url}${p}`, changeFrequency: "monthly", priority: p === "" ? 1 : p === "/book" || p === "/smartliving" || p.startsWith("/remodeling") ? 0.9 : 0.5 }));
}
