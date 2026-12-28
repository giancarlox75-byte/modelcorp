import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Terms of Service", description: "Terms for using the ModelCorp website.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <>
      <PageHead title={"Terms of Service"} intro={"These cover the website. Terms for the product itself will be published before it opens."} />
      <PageBody prose>
        <h2>Using this site</h2>
        <p>You may browse the site and create an account if registration is open. Please don&rsquo;t try to break it, copy it as your own or use someone else&rsquo;s email address.</p>
        <h2>What the site describes</h2>
        <p>ModelCorp is in development. Features marked first release, later release or long-term vision are plans and may change. The demonstrations use fictional companies and sample figures.</p>
        <h2>Prices</h2>
        <p>Prices shown are proposals. Nothing on this site can charge you, and choosing a plan is not a purchase.</p>
        <h2>No advice</h2>
        <p>Nothing here is financial, legal or tax advice.</p>
        <h2>Changes</h2>
        <p>We&rsquo;ll update this page when the terms change. Questions belong on our <Link href="/contact">contact page</Link>.</p>
      </PageBody>
    </>
  );
}
