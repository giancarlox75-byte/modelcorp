import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "About", description: "ModelCorp is building AI that finds what a business is missing, does the approved work and checks whether it helped.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <>
      <PageHead title={"We think most businesses already hold the answer."} intro={"It's in an email nobody answered, an estimate nobody followed up, or a cost nobody questioned. ModelCorp is being built to notice."} />
      <PageBody prose>
        <h2>What we&rsquo;re making</h2>
        <p>ModelCorp connects to the tools a business already uses, finds what is slipping or being missed, prepares the work to fix it, and waits for approval. Then it does the part most software skips: it comes back to see if the work made a difference.</p>
        <h2>Where we are</h2>
        <p>Early. The product is in development, and nobody can be charged for it today. This site shows what we&rsquo;re building, with a mark on each part that says how real it is.</p>
        <h2>What we hold ourselves to</h2>
        <ul>
          <li><b>Say how sure we are.</b> Facts, likely causes and unknowns are never mixed together.</li>
          <li><b>Ask before acting.</b> Nothing reaches a customer or touches money without a yes.</li>
          <li><b>Report failures too.</b> A result that didn&rsquo;t work is still worth knowing.</li>
          <li><b>Claim only what exists.</b> No borrowed logos, no made-up numbers.</li>
        </ul>
        <p style={{ marginTop: 32 }}><Link href="/vision">Read our vision</Link></p>
      </PageBody>
      <Closing location="about" />
    </>
  );
}
