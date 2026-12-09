import type { Metadata, Viewport } from "next";
import "@fontsource/space-grotesk/300.css";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "./globals.css";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    default: `${site.name} | Smarter Homes. Better Living. Lasting Value.`,
    template: `%s · ${site.name}`,
  },
  description:
    "Home improvement and modernization: remodeling, SmartLiving smart-home technology and energy-conscious upgrades, planned and coordinated through one company. Schedule a free home consultation.",
  metadataBase: new URL(site.url),
  openGraph: { type: "website", siteName: site.name, locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-ink text-white">{children}</body>
    </html>
  );
}
