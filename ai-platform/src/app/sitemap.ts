import type { MetadataRoute } from "next";
import { modules } from "@/config/platform";
import { site } from "@/config/site";

const pages = ["", "/platform", "/solutions", "/pricing", "/docs", "/help", "/updates", "/about", "/vision", "/contact", "/careers", "/security", "/privacy", "/terms", "/cookies", "/signup"];

export default function sitemap(): MetadataRoute.Sitemap {
  return [...pages, ...modules.map((m) => `/platform/${m.slug}`)].map((p) => ({ url: site.url + p }));
}
