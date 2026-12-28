import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";
import { site } from "@/config/site";

export const metadata: Metadata = { title: "Privacy Policy", description: "What this website collects, why, and what it doesn't.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <>
      <PageHead title={"Privacy Policy"} intro={"This covers the ModelCorp website. A fuller policy will come before the product handles any business data."} />
      <PageBody prose>
        <h2>What we collect</h2>
        <p>If accounts are open and you create one, we store your email address, your name if you give it, and the plan you showed interest in.</p>
        <p>The site records which pages and buttons are used, so we can improve it. These events never include your name, email or anything you type. They are only sent to an analytics service if one is in use and you have agreed.</p>
        <h2>What we don&rsquo;t collect</h2>
        <p>Payment details, business records and connections to other accounts. The demo runs in your browser with made-up data.</p>
        <h2>Who handles it</h2>
        <p>Accounts are stored with Supabase. Analytics, when used, goes through Google Tag Manager. Our hosting provider processes ordinary technical data such as IP addresses to deliver the site.</p>
        <h2>Your choices</h2>
        <p>You can ask to see, correct or delete your information{site.email ? <> by writing to <a href={`mailto:${site.email}`}>{site.email}</a></> : <>. The address for requests will be on our <Link href="/contact">contact page</Link></>}. We don&rsquo;t sell personal information.</p>
      </PageBody>
    </>
  );
}
