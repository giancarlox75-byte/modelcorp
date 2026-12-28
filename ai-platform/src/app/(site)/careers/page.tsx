import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Careers", description: "Working at ModelCorp.", alternates: { canonical: "/careers" } };

export default function CareersPage() {
  return (
    <>
      <PageHead title={"No open roles today."} intro={"When we're hiring, the jobs will be listed here, with what the work is and what it pays."} />
      <PageBody prose>
        <h2>What we&rsquo;ll look for</h2>
        <ul>
          <li><b>People who finish things.</b> And notice what was left out.</li>
          <li><b>Plain speakers.</b> If it can&rsquo;t be explained to a baker at six in the morning, it isn&rsquo;t clear yet.</li>
          <li><b>Respect for people&rsquo;s time.</b> The best feature is often one less step.</li>
        </ul>
      </PageBody>
    </>
  );
}
