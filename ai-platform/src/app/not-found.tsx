import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PageHead } from "@/components/Page";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main">
    <PageHead title="This page is missing. We noticed." intro="The address may have changed, or never existed.">
      <div className="btns">
        <Link href="/" className="btn btn-solid">
          Go to the home page
        </Link>
        <Link href="/help" className="btn btn-line">
          Visit the Help Center
        </Link>
      </div>
    </PageHead>
      </main>
      <Footer />
    </>
  );
}
