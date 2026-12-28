import type { Metadata } from "next";
import { Closing, Faq, PageBody, PageHead } from "@/components/Page";
import { pricingFaq } from "@/config/plans";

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
              { q: "Can I use ModelCorp today?", a: "Not yet. The product is in development. You can try the interactive demo on the home page, which is a scripted simulation." },
              { q: "Will I have to replace my software?", a: "No. ModelCorp is designed to work with the tools you already use." },
              { q: "Which tools will it connect to?", a: "Accounting and email come first. We'll name each connection on the site on the day it works, and not before." },
              { q: "Can I connect my own ChatGPT or Claude subscription?", a: "No. Personal subscriptions to AI assistants generally can't be used inside other products. ModelCorp will use AI providers through their business services, and the cost is part of your plan." },
              { q: "How is this different from an AI assistant?", a: "An assistant answers what you ask. ModelCorp is designed to bring you things you didn't know to ask about, and to check later whether acting on them helped." },
              { q: "Will it do things without telling me?", a: "Sending, spending, pricing and publishing are designed to wait for your approval, and every action is recorded." },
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
