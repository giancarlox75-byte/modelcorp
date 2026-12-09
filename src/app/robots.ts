import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/app", "/api", "/auth", "/setup", "/login", "/signup", "/p/", "/a/"] },
    sitemap: `${site.url}/sitemap.xml`,
  };
}
