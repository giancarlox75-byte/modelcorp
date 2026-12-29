import { Analytics } from "@/components/Analytics";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Slot } from "@/components/Slot";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main id="main">
        <Slot>{children}</Slot>
      </main>
      <Footer />
      <Analytics />
    </>
  );
}
