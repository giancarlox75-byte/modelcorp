import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/app", "/i/", "/booking/", "/api/", "/auth/"] }, sitemap: `${site.url}/sitemap.xml` };
}
