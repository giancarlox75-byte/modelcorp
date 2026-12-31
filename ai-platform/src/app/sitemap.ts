import type { MetadataRoute } from "next";
import { modules } from "@/config/platform";
import { posts } from "@/config/posts";
import { site } from "@/config/site";

const pages = ["", "/platform", "/solutions", "/pricing", "/docs", "/help", "/updates", "/blog", "/videos", "/amazon-fba", "/website-assistant", "/home-services", "/about", "/vision", "/contact", "/careers", "/security", "/privacy", "/terms", "/cookies", "/signup"];

export default function sitemap(): MetadataRoute.Sitemap {
  return [...pages, ...modules.map((m) => `/platform/${m.slug}`), ...posts.map((p) => `/blog/${p.slug}`)].map((p) => ({ url: site.url + p }));
}
