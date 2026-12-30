import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Privacy Policy", description: "What ModelCorp collects, why, who handles it and how to delete it.", alternates: { canonical: "/privacy" } };

export default function PrivacyPage() {
  return (
    <>
      <PageHead title="Privacy Policy" intro="What we keep, who else handles it, and how to take it with you or delete it." />
      <PageBody prose>
        <h2>What we keep</h2>
        <ul>
          <li><b>Your account.</b> Your email address, your name if you give it, your plan and your settings.</li>
          <li><b>Your work.</b> Chats, projects, documents, files, customers, tasks, quotes, invoices, money records, websites, the facts ModelCorp remembers, routines and your activity log. This includes anything it read from your apps to answer you.</li>
          <li><b>Your connections.</b> Which apps you connected, what they allow, and encrypted keys to reach them.</li>
          <li><b>Usage.</b> How much AI work you used and what it cost, and errors, so we can bill correctly and fix problems.</li>
          <li><b>Feedback</b> you send us.</li>
        </ul>
        <h2>Your customers&rsquo; information</h2>
        <p>When you store details of your own customers, or your ModelCorp website, booking page or website assistant collects them, you decide how they&rsquo;re used and we handle them only for you. Tell your customers what you do with them. If you&rsquo;re one of those customers, ask the business to see or delete your details.</p>
        <p>If a business switches it on, ModelCorp sends its invoices, reminders and review requests by email. Every such email has a link to stop them, and we keep that choice.</p>
        <h2 id="assistant">Assistants on other websites</h2>
        <p>Some businesses use a ModelCorp assistant to answer their visitors. If you write to one, your messages go to our AI provider so it can answer. The business can read the conversation and any contact details you give. We keep it for that business until 180 days after your last message, with a scrambled form of your network address that we only use to limit misuse. The business can delete it sooner, and it decides what happens to your details, so ask it first.</p>
        <h2 id="trying">Trying the chat without an account</h2>
        <p>When you use the chat on our home page, your messages go to our AI provider so it can answer. We keep the conversation for seven days, with a scrambled form of your network address that we only use to limit how much one connection can send. Then we delete both. If you open an account in the same browser before then, the conversation becomes your first chat. Please don&rsquo;t put private details in it.</p>
        <h2>How we use it</h2>
        <p>To do the work you ask for, run your account, bill you and keep the service working. We don&rsquo;t sell personal information. We don&rsquo;t use data from your Google account for advertising, or to train AI models.</p>
        <h2>Who else handles it</h2>
        <ul>
          <li><b>AI providers.</b> Your messages, and what&rsquo;s needed to answer them, go to Anthropic, and may go to OpenAI or Google if we use them for your request. They process it under their business terms and may keep it for a limited time.</li>
          <li><b>Supabase</b> stores accounts, work and files.</li>
          <li><b>Resend</b> delivers the emails ModelCorp sends, such as news of an inquiry, if they&rsquo;re switched on.</li>
          <li><b>Twilio</b> delivers text reminders, if the business uses them and the person asked for one. It receives the phone number and the text.</li>
          <li><b>Google</b>, if you choose to sign in with it, tells us your name, email address and picture.</li>
          <li><b>Your browser</b> turns speech into words if you press the microphone. Some browsers send the sound to their maker, such as Google or Apple, to do that. We only receive the words, once you send them.</li>
          <li><b>Stripe</b> handles payments, for your plan and, if you switch on card payments, between you and your customers. We never receive a card number. When your customer pays an invoice, Stripe gets its number, amount, and the customer&rsquo;s name and email address.</li>
          <li><b>Cloudflare</b> delivers the site and any domain you connect, and processes technical data such as IP addresses.</li>
          <li><b>Apps you connect</b> receive the requests ModelCorp makes for you.</li>
          <li><b>Google Tag Manager</b>, only if analytics is in use and you agreed. It never receives your name, email or anything you type.</li>
        </ul>
        <h2>If you share a workspace</h2>
        <p>Everyone in a workspace can see its chats, projects, documents, files, customers and money records. Whoever has the private link to a quote or invoice can open it.</p>
        <h2>How long, and your choices</h2>
        <p>We keep your work until you delete it. In Settings you can export it, disconnect apps, or delete the workspace and everything in it. Copies in backups disappear as the backups expire. For anything else, use our <Link href="/contact">contact page</Link>.</p>
      </PageBody>
    </>
  );
}
