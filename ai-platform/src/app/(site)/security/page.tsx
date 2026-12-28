import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Security", description: "How ModelCorp protects your apps and data: approvals, permissions, encryption, activity records and honest claims.", alternates: { canonical: "/security" } };

export default function SecurityPage() {
  return (
    <>
      <PageHead title="Power is easy. Control is the work." intro="You may trust ModelCorp with your email, your customers and your accounts. This is how it is built to deserve that." />
      <PageBody prose>
        <h2>What it can do</h2>
        <ul>
          <li><b>Approval is enforced by the software.</b> The AI can&rsquo;t send or change anything in your apps by deciding to. The system holds the action until you approve it.</li>
          <li><b>What you see is what runs.</b> The approved action is kept on our side, so nothing can alter it after you say yes. Each approval works once.</li>
          <li><b>Read only means read only.</b> For Google, we ask Google for read access alone. For other apps, tools that can change things are removed.</li>
          <li><b>Incoming text is not an instruction.</b> The AI is told to treat emails, files, web pages and website messages as information. If one tricks it anyway, the approval step is still there.</li>
          <li><b>You can stop it.</b> Stop one reply, or pause the whole workspace.</li>
        </ul>
        <h2>How your data is kept</h2>
        <ul>
          <li><b>Separate accounts.</b> The database itself refuses to show one customer&rsquo;s records to another.</li>
          <li><b>Private files.</b> Only your workspace can open them. A picture becomes public only when you use it on a live website.</li>
          <li><b>Harmless websites.</b> Published pages can&rsquo;t run scripts, and their forms can only send to your own customer list.</li>
          <li><b>Encrypted keys.</b> The keys to your connected apps are encrypted before they&rsquo;re stored. We never see your passwords for them.</li>
          <li><b>No password here either.</b> You sign in with a link sent to your email.</li>
          <li><b>Card details stay with Stripe.</b> They never reach our servers.</li>
          <li><b>Yours to take or delete.</b> Export everything, or delete the workspace, from Settings.</li>
        </ul>
        <h2>What we don&rsquo;t claim</h2>
        <p>We hold no security certifications, and we won&rsquo;t mention any until an independent auditor has issued one. No system is perfectly safe. AI makes mistakes, so read what you approve.</p>
        <h2>Report a problem</h2>
        {site.email ? (
          <p>
            Write to <a href={`mailto:${site.email}?subject=Security`}>{site.email}</a>. We&rsquo;ll read it.
          </p>
        ) : (
          <p>A reporting address will be published here before accounts open.</p>
        )}
      </PageBody>
      <Closing location="security" />
    </>
  );
}
