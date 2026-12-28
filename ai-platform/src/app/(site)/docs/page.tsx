import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Documentation", description: "How to use ModelCorp: accounts, chats, projects, connections, approvals, routines and credits.", alternates: { canonical: "/docs" } };

export default function DocsPage() {
  return (
    <>
      <PageHead title="How ModelCorp works." intro="Everything you need to set it up and run it yourself." />
      <PageBody prose>
        <h2>Start</h2>
        <ol>
          <li><b>Create an account.</b> Enter your email and open the link we send. There&rsquo;s no password.</li>
          <li><b>Say who it&rsquo;s for.</b> Yourself, a new idea, a business or a team. Then describe your goals in a sentence or two.</li>
          <li><b>Connect an app.</b> Optional. You can do it later.</li>
          <li><b>Create a project and ask for something.</b> A clear result works best: &ldquo;a 90-day marketing plan for my bakery&rdquo; beats &ldquo;help with marketing&rdquo;.</li>
        </ol>
        <h2 id="chat">Chats and projects</h2>
        <p>A project keeps a goal together with its chats, documents and memory. ModelCorp remembers lasting facts, such as what you sell or when you deliver. You can read them and delete any of them in Settings.</p>
        <h2 id="connections">Connections</h2>
        <p>Open Connections, choose an app and sign in at the app itself. For each one, pick what it allows:</p>
        <ul>
          <li><b>Read only.</b> ModelCorp can look things up. It can&rsquo;t change anything.</li>
          <li><b>Ask before every change.</b> It can also prepare changes, and each one waits for your approval.</li>
        </ul>
        <p>You can add a service that isn&rsquo;t listed if it supports MCP, an open standard for connecting AI. Paste its address, and an access token if it needs one. Services you add this way ask before every action, even reading. <Link href="/platform/connect">See the apps</Link>.</p>
        <h2 id="approvals">Approvals</h2>
        <p>When an action needs approval, the chat shows exactly what will happen. Approve it and it runs, once. Decline it, or simply write something else, and it doesn&rsquo;t.</p>
        <h2 id="routines">Routines</h2>
        <p>Ask for something &ldquo;every Monday&rdquo; or &ldquo;every month&rdquo; and approve the routine. The result arrives in the same chat. Anything that needs approval waits there until you&rsquo;re back. Turn routines off in Settings.</p>
        <h2 id="credits">Credits</h2>
        <p>AI work uses credits, and one credit covers one US cent of what the AI providers charge. Short questions use a few. Long research uses many. The app always shows what you have left. <Link href="/pricing">See plans</Link>.</p>
        <h2 id="limits">What it can&rsquo;t do</h2>
        <ul>
          <li>Take payments, sign contracts, register a company, place ads or put a website online. It prepares those, and you finish them.</li>
          <li>Open files you attach. Paste the text instead.</li>
          <li>Be right every time. Check anything that matters, and ask a professional about law, tax and health.</li>
        </ul>
      </PageBody>
      <Closing location="docs" />
    </>
  );
}
