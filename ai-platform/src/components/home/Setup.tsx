import { sampleBusiness } from "@/config/findings";
import { Cta } from "../ui";

type Mark = "verified" | "likely" | "unknown";
const lines: { part: string; items: [Mark, string][] }[] = [
  { part: "Sales", items: [["verified", "11 quotes have had no follow-up since October."], ["likely", "Customers who hear back within a day say yes more often."]] },
  { part: "Money", items: [["verified", "Four invoices, $6,300 in all, are more than 30 days late."], ["verified", "Delivery went from $90 to $170 an order."]] },
  { part: "Customers", items: [["likely", "Six past customers would order again if someone asked."], ["unknown", "How many people call and never leave a message."]] },
];
const words: Record<Mark, string> = { verified: "Verified", likely: "Likely", unknown: "Not known" };

export function Setup() {
  return (
    <section className="assess white">
      <div className="wrap assess-grid">
        <div className="assess-text">
          <h2>Set it up yourself. Start with a chat.</h2>
          <p>No sales call, no onboarding meeting, nobody to wait for. You can connect nothing at all and still get to work.</p>
          <ol>
            <li>
              <b>Create your account.</b> One email. No password, no card.
            </li>
            <li>
              <b>Say what you&rsquo;re trying to do.</b> For yourself, a new idea, a business or a team.
            </li>
            <li>
              <b>Connect an app, if you like.</b> Choose read only, or ask first.
            </li>
            <li>
              <b>Start your first project.</b> Then ask for something.
            </li>
          </ol>
          <Cta href="/signup" name="get_started" location="setup">
            Get started with ModelCorp
          </Cta>
        </div>

        <article className="report">
          <header>
            <h3>What your business is missing</h3>
            <p>A sample document, for the fictional {sampleBusiness}</p>
          </header>
          {lines.map((l) => (
            <section key={l.part}>
              <h4>{l.part}</h4>
              <ul>
                {l.items.map(([m, t]) => (
                  <li key={t}>
                    <span className="proof">
                      <i className={`mark mark-${m}`} aria-hidden />
                      {words[m]}
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          <footer>
            <h4>Start here</h4>
            <p>Write to three quiet customers this week. The drafts are ready for you to approve.</p>
          </footer>
        </article>
      </div>
    </section>
  );
}
