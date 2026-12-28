import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Contact", description: "How to reach ModelCorp.", alternates: { canonical: "/contact" } };

export default function ContactPage() {
  return (
    <>
      <PageHead title="Talk to us." intro="ModelCorp is made to be used without us. If something is broken, or you have an idea, we want to know." />
      <PageBody prose>
        <h2>Already have an account?</h2>
        <p>Send feedback from <Link href="/app/settings">Settings</Link>. It reaches us with the details we need to fix things.</p>
        {site.email ? (
          <>
            <h2>Email</h2>
            <p>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </p>
          </>
        ) : (
          <>
            <h2>Our email address is on its way</h2>
            <p>We haven&rsquo;t opened a public inbox yet, and we&rsquo;d rather say so than give you a form that goes nowhere. It will appear on this page.</p>
          </>
        )}
        <h2>Things you can do yourself</h2>
        <p>Change or cancel a plan, disconnect an app, export your data and delete your account are all in Settings. The <Link href="/help">Help Center</Link> answers the most common questions.</p>
      </PageBody>
    </>
  );
}
