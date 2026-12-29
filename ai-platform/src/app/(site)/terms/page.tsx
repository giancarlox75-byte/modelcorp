import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Terms of Service", description: "The terms for using ModelCorp.", alternates: { canonical: "/terms" } };

export default function TermsPage() {
  return (
    <>
      <PageHead title="Terms of Service" intro="The rules for using ModelCorp, in plain words." />
      <PageBody prose>
        <h2>The service</h2>
        <p>ModelCorp is software you operate yourself. We provide the platform. We don&rsquo;t do work on your behalf, give professional advice or manage your business.</p>
        <h2>Your account</h2>
        <p>Use your own email address and keep it secure. You&rsquo;re responsible for what happens in your workspace, including the people you invite and the actions you approve. Connect only apps and data you&rsquo;re allowed to use.</p>
        <h2>AI makes mistakes</h2>
        <p>Results can be wrong, incomplete or out of date. Check them before you rely on them. Nothing here is legal, financial, tax or medical advice.</p>
        <h2>Your work is yours</h2>
        <p>You keep the rights to what you put in and what you make. You let us process it only as needed to run the service.</p>
        <h2>Your websites and invoices</h2>
        <p>You&rsquo;re responsible for what you publish and send, for the taxes and wording your invoices need, and for how you use your customers&rsquo; details. Don&rsquo;t publish anything that deceives people, copies someone else or asks for passwords or card numbers. We may take a website or an app down if it does.</p>
        <h2>Automatic emails and texts</h2>
        <p>If you switch on repeat invoices, reminders, review requests or texts, they go out in your name. Use them only for your own customers and real invoices, and follow the rules on messages where you and they live. We may limit or stop them if people complain.</p>
        <h2>Card payments, bookings and domains</h2>
        <p>If your customers pay you by card, the sale is between you and them, in your own Stripe account and under Stripe&rsquo;s terms. Refunds, disputes and Stripe&rsquo;s fees are yours. We don&rsquo;t hold the money. You&rsquo;re responsible for keeping the appointments people book, and only connect a domain you own.</p>
        <h2>What&rsquo;s not allowed</h2>
        <p>Breaking the law, spam, fraud, harming people, attacking the service or getting around its limits, reselling it without permission. We may suspend accounts that do these things.</p>
        <h2>Paying</h2>
        <p>Paid plans renew automatically, monthly or yearly, until you cancel. You can change or cancel your plan in Settings, and it lasts until the end of the period you paid for. Credits renew monthly, don&rsquo;t carry over and have no cash value. The same goes for extra credits from inviting a friend. We can withhold them if invitations are misused, and change or end the offer for future invitations. If we change a price, we&rsquo;ll tell you before it applies to you.</p>
        <h2>Leaving</h2>
        <p>You can delete your workspace at any time, which also cancels the subscription.</p>
        <h2>Changes and questions</h2>
        <p>We&rsquo;ll update this page when the terms change. Questions belong on our <Link href="/contact">contact page</Link>.</p>
      </PageBody>
    </>
  );
}
