import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Security", description: "The principles ModelCorp is being designed around: permissions, approvals, activity records and honest claims.", alternates: { canonical: "/security" } };

export default function SecurityPage() {
  return (
    <>
      <PageHead title={"Power is easy. Control is the work."} intro={"You may one day trust ModelCorp with your email, your clients and your accounts. These are the rules we're designing it around."} />
      <PageBody prose>
        <h2>Principles</h2>
        <ul>
          <li><b>You grant each permission.</b> Reading and changing are separate, and either can be taken back.</li>
          <li><b>Sensitive actions wait.</b> Sending, spending, pricing and publishing need approval.</li>
          <li><b>Everything is recorded.</b> What an agent did, when, and who approved it.</li>
          <li><b>You can stop it.</b> Pause one agent, or all of them.</li>
          <li><b>Access in plain words.</b> Each connection says what can be read and what can&rsquo;t.</li>
          <li><b>Incoming text is not an instruction.</b> An email that tells an agent what to do is treated as content, not as a command.</li>
        </ul>
        <h2>What&rsquo;s true today</h2>
        <p>These are design principles for a product in development. We hold no security certifications, and we won&rsquo;t mention any until an independent auditor has issued one. No business accounts can be connected yet.</p>
        <h2>This website</h2>
        <p>If accounts are open, sign-in is by email link and handled by Supabase, so there is no password to steal. Payment details are never requested here.</p>
        <h2>Report a problem</h2>
        {site.email ? (
          <p>
            Write to <a href={`mailto:${site.email}?subject=Security`}>{site.email}</a>. We&rsquo;ll read it.
          </p>
        ) : (
          <p>A reporting address will be published here before the product opens.</p>
        )}
      </PageBody>
      <Closing location="security" />
    </>
  );
}
