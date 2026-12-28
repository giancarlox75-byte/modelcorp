import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "About", description: "ModelCorp is a self-service AI platform: one chat that researches, plans, writes and does the work you approve.", alternates: { canonical: "/about" } };

export default function AboutPage() {
  return (
    <>
      <PageHead title="AI should leave you with less to do." intro="Most of it leaves you with more to read. ModelCorp is one chat that carries the work through to the end, and asks before it acts." />
      <PageBody prose>
        <h2>What we make</h2>
        <p>ModelCorp is software you use by yourself. You describe what you want, and it plans the work, researches it, writes it and carries it out in the apps you connect. It&rsquo;s for anyone with more to do than hours to do it in: one person, a new idea, an established business or a team.</p>
        <h2>What we don&rsquo;t do</h2>
        <p>We&rsquo;re not an agency, and there are no consultants behind the curtain. Nobody here reads your chats to do the work for you. We build and run the platform. You run your work.</p>
        <h2>What we hold ourselves to</h2>
        <ul>
          <li><b>Ask before acting.</b> Nothing is sent or changed in your apps without a yes.</li>
          <li><b>Say how sure we are.</b> Facts, estimates and unknowns are kept apart.</li>
          <li><b>Let people leave.</b> Cancel, export and delete are buttons, not requests.</li>
          <li><b>Claim only what exists.</b> No borrowed logos, no made-up numbers. Plans are marked as plans.</li>
        </ul>
        <p style={{ marginTop: 32 }}><Link href="/vision">Read our vision</Link></p>
      </PageBody>
      <Closing location="about" />
    </>
  );
}
