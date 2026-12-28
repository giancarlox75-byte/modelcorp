import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Our vision", description: "The ModelCorp vision: an ongoing cycle of finding, fixing and learning for every business.", alternates: { canonical: "/vision" } };

export default function VisionPage() {
  return (
    <>
      <PageHead title={"Running a business should teach you something every week."} intro={"Today most of the lessons are lost. We want to build the system that catches them."} />
      <PageBody prose>
        <h2>The loop</h2>
        <p>Good operators do the same thing over and over: notice something, decide what to do, do it, and see if it helped. The noticing and the checking are the first to go when things get busy. That&rsquo;s the part we want to take on.</p>
        <h2>First, one trade</h2>
        <p>We&rsquo;re starting with contractors and remodelers. It&rsquo;s better to know one kind of business well than to be vaguely helpful to all of them.</p>
        <h2>Then, more of the business</h2>
        <p>With each kind of business we learn, ModelCorp should get better at knowing what to look for, and more honest about what usually works.</p>
        <h2>In the long run</h2>
        <p>We imagine an operating system for a business: one place that understands how the work gets done, coordinates specialists to improve it, and leaves the decisions with you. That&rsquo;s a vision, not a product announcement. <Link href="/updates">See what comes first</Link>.</p>
      </PageBody>
      <Closing location="vision" />
    </>
  );
}
