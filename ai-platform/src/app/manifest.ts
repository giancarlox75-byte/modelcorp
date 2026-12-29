import type { MetadataRoute } from "next";
import { site } from "@/config/site";

/** Lets people put ModelCorp on their phone or computer like any other app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: site.name,
    short_name: site.name,
    description: site.description,
    id: "/app",
    start_url: "/app",
    display: "standalone",
    background_color: "#0a0a0a",
    theme_color: "#0a0a0a",
    icons: [
      { src: "/icons/192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "New chat", url: "/app" },
      { name: "Today", url: "/app/today" },
      { name: "New invoice", url: "/app/money/new?kind=invoice" },
    ],
  };
}
