import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: "How to reach ModelCorp.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <>
      <PageHead title={"Talk to us."} intro={"Questions, ideas, or a business with a leak you can't find: we'd like to hear about it."} />
      <PageBody prose>
        {site.email ? (
          <>
            <h2>Email</h2>
            <p>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
          </>
        ) : (
          <>
            <h2>Our contact address is on its way</h2>
            <p>We haven&rsquo;t opened a public inbox yet, and we&rsquo;d rather say so than give you a form that goes nowhere. It will appear on this page.</p>
          </>
        )}
        <h2>You may not need to wait</h2>
        <p>The <Link href="/help">Help Center</Link> answers the most common questions, and <Link href="/updates">Updates</Link> shows what we&rsquo;re working on.</p>
      </PageBody>
    </>
  );
}
