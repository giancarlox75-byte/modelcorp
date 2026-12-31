import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { ASSIST_KEEP_DAYS } from "@/config/assistant";

export const metadata: Metadata = {
  title: "An AI assistant for your website",
  description: "It answers your visitors, finds out what they need, and brings you leads and bookings. Add it to your website with one line.",
  alternates: { canonical: "/website-assistant" },
};

const does: [string, string][] = [
  ["Answers questions", "What you do, what it costs, when you're open. It only says what you told it, and never makes up a price."],
  ["Finds you leads", "It asks what the person needs and how soon, then gets a name and a way to reach them."],
  ["Books them in", "If you use online booking, it offers your free times and books the one they choose."],
  ["Hands over", "Complaints, discounts and anything you list go to you, with the whole conversation. If it can't wait, it gives out your emergency number."],
  ["Knows your hours", "It tells people when you're open and how soon you reply. It can answer day and night, or only when you're closed."],
  ["Writes it down", "Each lead is saved as a customer, with a task to reply on your Today page and an email to you."],
  ["Shows what came of it", "How many of its people booked, got a quote, said yes and paid, counted from your records."],
  ["Tells you what's missing", "Questions it couldn't answer are listed, so you can add the answers."],
];
const steps: [string, string][] = [
  ["Tell it about your business", "Prices, hours, common questions, what to ask a lead, and how it should sound."],
  ["Try it yourself", "Talk to it the way a customer would. Nothing is saved while you test."],
  ["Paste one line into your website", "It works where your website lets you add custom code. No website? Share its link instead."],
];

export default function WebsiteAssistant() {
  const rows = (list: [string, string][]) => (
    <dl className="rows">
      {list.map(([t, d]) => (
        <div key={t}>
          <dt>{t}</dt>
          <dd>{d}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <>
      <PageHead title="It answers while you work." intro="Put a ModelCorp assistant on your website. It talks with your visitors, finds out what they need, and brings you leads and bookings." />
      <PageBody>
        <div className="split">
          <h2>What it does</h2>
          {rows(does)}
        </div>
        <div className="split">
          <h2>How it goes</h2>
          <figure className="talk-sample">
            <p>Do you clean ovens too?</p>
            <p>Yes, it&rsquo;s $45 on top of a home clean. Is it for one clean or something regular?</p>
            <p>Every two weeks, 3 bedrooms</p>
            <p>Got it. Thursday at 1:00 PM is free for a first visit. Shall I book it? I just need your name and email.</p>
            <figcaption>A made-up example.</figcaption>
          </figure>
        </div>
        <div className="split">
          <h2>Set it up</h2>
          {rows(steps)}
        </div>
        <div className="split">
          <h2>Good to know</h2>
          <ul className="rows">
            <li>It&rsquo;s an AI, it says so, and it can be wrong. You can read every conversation.</li>
            <li>It answers visitors on Pro and Business, and uses your credits. You set the most it may use each month. After that, visitors can still leave a message.</li>
            <li>It writes. It doesn&rsquo;t answer phone calls or text messages.</li>
            <li>Conversations are deleted {ASSIST_KEEP_DAYS} days after the last message.</li>
          </ul>
        </div>
      </PageBody>
      <Closing title="Stop missing people who ask." location="website-assistant" />
    </>
  );
}
