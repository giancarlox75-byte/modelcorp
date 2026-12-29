import type { Metadata } from "next";
import { Closing, Faq, PageBody, PageHead } from "@/components/Page";
import { offered } from "@/config/connectors";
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
              { q: "Can I use ModelCorp today?", a: accountsOpen ? "Yes. Type in the box on the home page: you get three messages without an account. After that, a free account carries on the same chat." : "Not yet. The app is built, and accounts will open once its services are connected. Until then you can watch the demo on the Platform page, which is a scripted simulation." },
              { q: "Do I need to talk to anyone to set it up?", a: "No. Sign-up, connections, billing, cancelling and deleting your data are all things you do yourself." },
              { q: "Which AI does it use?", a: "Anthropic's Claude models. Choose Opus, Sonnet or Haiku on any plan, and Fable on Pro and Business, or let ModelCorp choose. Models from OpenAI and Google are planned." },
              { q: "Which apps can I connect?", a: `${offered.map((c) => c.name).join(", ")}, and any other service that supports MCP. The Updates page lists what's planned.` },
              { q: "Will it do things without asking?", a: "It will search, read, write drafts and save documents, customers, tasks and records in your own workspace without asking. The only exceptions are things you switched on yourself to run on their own, such as invoice reminders. Sending email, finishing an invoice, publishing a website, or changing anything in a connected app always waits for your approval." },
              { q: "How is this different from an AI assistant?", a: "It's built around finishing work: projects that remember, approvals before every action, routines, and one place for your apps. Some assistants do parts of this too, so try both." },
              { q: "Can it put my website online?", a: "Yes. It makes a one-page website and, once you approve, puts it online at a ModelCorp address. On Pro and Business it can use a domain you own: ModelCorp shows you the two records to add where you bought it. You can also download the website for any other host." },
              { q: "How do my customers pay by card?", a: "Under Settings, set up card payments with Stripe. It opens a Stripe account in your name. After that, each invoice's link has a Pay button. The money, refunds and disputes are between you, your customer and Stripe, and ModelCorp records what was paid." },
              { q: "Can I use it on my phone?", a: "Yes. It works in your phone's browser, and you can add it to your home screen so it opens like an app. Settings shows how. You can also talk instead of typing in browsers that support it." },
              { q: "Can people book a time with me?", a: "Yes. Under Bookings, add what people can book and when you're open, then share the link or put it on your website. It doesn't read your Google Calendar yet, so keep other appointments free on the same page." },
              { q: "Can I run my whole business in it?", a: "You can keep customers, bookings, quotes, invoices, income and costs in it, next to the chat. It doesn't connect to your bank, run payroll or file taxes. For those, connect or keep the service you use." },
              { q: "Which files can I give it?", a: "PDFs, photos, Word (.docx), Excel (.xlsx), CSV and text files, up to 10 MB each and five to a message." },
              { q: "Can it run my ads?", a: "Not yet. It writes the ads and the plan, and you place them." },
              { q: "How do I delete my data?", a: "In Settings, choose Delete this workspace. That cancels the subscription and removes everything in it: chats, documents, files, customers, invoices, live websites and connections." },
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
