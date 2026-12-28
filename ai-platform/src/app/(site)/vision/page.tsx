import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Our vision", description: "Where ModelCorp is going: one intelligence that understands your work and helps you run it.", alternates: { canonical: "/vision" } };

export default function VisionPage() {
  return (
    <>
      <PageHead title="Everyone should have a team behind them." intro="Big companies have researchers, analysts, writers and assistants. Most people have themselves, and the evening." />
      <PageBody prose>
        <h2>What we believe</h2>
        <p>The hard part of running anything isn&rsquo;t knowing one answer. It&rsquo;s noticing what matters, deciding, doing the work and remembering what you learned. AI can now help with every one of those, but only if it&rsquo;s one system instead of nine tabs.</p>
        <h2>Now</h2>
        <p>One chat, several specialists, the first few apps, and approvals you can rely on. Useful on its first day, for one person or a small team.</p>
        <h2>Next</h2>
        <p>More of the apps people already run on, and finished work that goes further: websites on your own domain, books that reconcile, campaigns that launch when you say so.</p>
        <h2>In the long run</h2>
        <p>We imagine an operating system for work: it understands how your business runs, coordinates the specialists to improve it, and leaves the decisions with you. That&rsquo;s a vision, not a product announcement. <Link href="/updates">See what exists today</Link>.</p>
      </PageBody>
      <Closing location="vision" />
    </>
  );
}
