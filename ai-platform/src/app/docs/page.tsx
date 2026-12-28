import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Documentation", description: "How ModelCorp is designed to work: findings, confidence, approvals and results.", alternates: { canonical: "/docs" } };

export default function DocsPage() {
  return (
    <>
      <PageHead title={"How ModelCorp works."} intro={"A short guide to the ideas behind the product. Setup instructions will join it when there is something to set up."} />
      <PageBody prose>
        <h2>Findings</h2>
        <p>A finding is something ModelCorp noticed without being asked. Each one says what happened, why it matters, what it can&rsquo;t see and which records it came from.</p>
        <h2>Confidence</h2>
        <ul>
          <li><b>Verified.</b> It is in your records, and you can open them.</li>
          <li><b>Likely.</b> The evidence points this way, but it could be wrong.</li>
          <li><b>Not known.</b> The information is missing. ModelCorp says so and doesn&rsquo;t guess.</li>
        </ul>
        <h2>Agents</h2>
        <p>Agents prepare the work. Each has one job, a list of what it can use and things it must ask about. <Link href="/platform/agents">See all of them</Link>.</p>
        <h2>Approvals</h2>
        <p>Anything that contacts a customer, spends money, changes a price or publishes something stops and waits. You can edit it, approve it or drop it.</p>
        <h2>Results</h2>
        <p>Before an action starts, ModelCorp writes down what it expects. Later it compares that with what happened. In a small business one result rarely proves a cause, so results are described as what happened, not as what ModelCorp achieved.</p>
      </PageBody>
      <Closing location="docs" />
    </>
  );
}
