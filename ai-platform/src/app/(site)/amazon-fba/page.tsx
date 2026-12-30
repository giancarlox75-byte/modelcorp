import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { FbaCalculator } from "@/components/FbaCalculator";

export const metadata: Metadata = {
  title: "Start and run an Amazon FBA business",
  description: "Research a product, check the profit, write the listing and know when to reorder. Includes a free Amazon FBA profit calculator.",
  alternates: { canonical: "/amazon-fba" },
};

const start = [
  ["Find a product", "Say your budget and what interests you. It researches ideas on the web, with links, and says what it couldn't check."],
  ["Check the profit first", "Price, product cost, shipping, fees and ads, worked out before you order anything."],
  ["Talk to suppliers", "Messages asking for samples, prices and safety papers, ready for you to send."],
  ["Write the listing", "Title, bullet points, description and search terms, from the facts you give it."],
  ["Follow a plan", "The steps in order, saved as tasks with dates on your Today page."],
];
const run = [
  ["Know what each sale earns", "Every product with its real profit, not only its sales."],
  ["Order in time", "It works out when stock runs out and by when to reorder."],
  ["Update from your reports", "Attach a report from Seller Central and your products are brought up to date."],
  ["See what's slipping", "Products that lose money or are about to sell out appear on your Check-up page."],
  ["Improve what you have", "Better listings, ad ideas and answers to buyers, drafted for you."],
];

export default function FbaPage() {
  return (
    <>
      <PageHead title="Start on Amazon. Know your numbers." intro="With FBA, you send your products to Amazon, and Amazon stores and ships them. ModelCorp helps you choose what to sell, set it up and keep it profitable." />
      <PageBody>
        <section className="audience" id="calculator">
          <h2>What would one sale leave you?</h2>
          <FbaCalculator />
        </section>
        {([["Starting out", start], ["Already selling", run]] as const).map(([name, list]) => (
          <div className="split" key={name}>
            <h2>{name}</h2>
            <dl className="rows">
              {list.map(([t, d]) => (
                <div key={t}>
                  <dt>{t}</dt>
                  <dd>{d}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
        <div className="split">
          <h2>Good to know</h2>
          <ul className="rows">
            <li>It can&rsquo;t connect to Seller Central yet. You attach reports, and you make the changes on Amazon yourself.</li>
            <li>You open your own Amazon seller account. Amazon charges its own fees, and they change.</li>
            <li>Nobody can promise that a product will sell. Start small and order samples first.</li>
            <li>ModelCorp isn&rsquo;t part of Amazon, and Amazon doesn&rsquo;t endorse it. Amazon and FBA are Amazon&rsquo;s names.</li>
          </ul>
        </div>
      </PageBody>
      <Closing title="What would you sell?" location="amazon-fba" />
    </>
  );
}
