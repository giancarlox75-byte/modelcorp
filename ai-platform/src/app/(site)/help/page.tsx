import type { Metadata } from "next";
import { Closing, Faq, PageBody, PageHead } from "@/components/Page";
import { connectors } from "@/config/connectors";
import { pricingFaq } from "@/config/plans";
import { accountsOpen } from "@/config/site";

export const metadata: Metadata = { title: "Help Center", description: "Answers to common questions about ModelCorp accounts, data, availability and plans.", alternates: { canonical: "/help" } };

export default function HelpPage() {
  return (
    <>
      <PageHead title={"Good questions."} intro={"Straight answers about what ModelCorp does today, what it doesn't, and what it costs."} />
      <PageBody>
        <div className="split">
          <h2>About the product</h2>
          <Faq
            items={[
              { q: "Can I use ModelCorp today?", a: accountsOpen ? "Yes. Create a free account and start a chat. The demo on the home page is a scripted simulation, but the app is the real thing." : "Not yet. The app is built, and accounts will open once its services are connected. Until then you can try the demo on the home page, which is a scripted simulation." },
              { q: "Do I need to talk to anyone to set it up?", a: "No. Sign-up, connections, billing, cancelling and deleting your data are all things you do yourself." },
              { q: "Which AI does it use?", a: "Anthropic's Claude models. Choose Opus, Sonnet or Haiku on any plan, and Fable on Pro and Business, or let ModelCorp choose. Models from OpenAI and Google are planned." },
              { q: "Which apps can I connect?", a: `${connectors.map((c) => c.name).join(", ")}, and any other service that supports MCP. The Updates page lists what's planned.` },
              { q: "Will it do things without asking?", a: "It will search, read, write drafts in the chat and save documents without asking. Sending email, or changing anything in a connected app, always waits for your approval." },
              { q: "How is this different from an AI assistant?", a: "It's built around finishing work: projects that remember, approvals before every action, routines, and one place for your apps. Some assistants do parts of this too, so try both." },
              { q: "Can it publish a website or run my ads?", a: "Not yet. It makes a complete one-page website you can download and put online with any host, and it writes ads for you to place." },
              { q: "How do I delete my data?", a: "In Settings, choose Delete this workspace. That cancels the subscription and removes the chats, documents and connections." },
            ]}
          />
        </div>
        <div className="split">
          <h2>About paying</h2>
          <Faq items={pricingFaq} />
        </div>
      </PageBody>
      <Closing location="help" />
    </>
  );
}
