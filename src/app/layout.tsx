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
    default: `${site.name} | Kitchen, bathroom & basement remodeling, designed in 3D`,
    template: `%s · ${site.name}`,
  },
  description:
    "Design-build remodeling for kitchens, bathrooms, basements and living spaces. See your new room in 3D at a free in-home consultation, then get a written proposal before work begins.",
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
