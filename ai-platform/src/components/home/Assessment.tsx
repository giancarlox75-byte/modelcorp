import { sampleBusiness } from "@/config/findings";
import { Cta } from "../ui";

type Mark = "verified" | "likely" | "unknown";
const lines: { part: string; items: [Mark, string][] }[] = [
  { part: "How you work today", items: [["verified", "Estimates are written in one tool, sent by email and tracked in memory."], ["likely", "You are the only person who follows up."]] },
  { part: "Sales and money", items: [["verified", "Kitchens earn 34% gross margin. Basements earn 19%."], ["verified", "Four invoices are more than 30 days late."]] },
  { part: "Customers", items: [["likely", "Clients who hear back within a day say yes more often."], ["unknown", "How many people call and never leave a message."]] },
  { part: "Missed opportunities", items: [["verified", "11 estimates have had no follow-up since October."], ["likely", "Past clients are your cheapest next project."]] },
];
const words: Record<Mark, string> = { verified: "Verified", likely: "Likely", unknown: "Not known" };

export function Assessment() {
  return (
    <section className="assess white">
      <div className="wrap assess-grid">
        <div className="assess-text">
          <h2>It begins with a straight answer about your business.</h2>
          <p>Tell us what you do, connect one tool, and ModelCorp writes your first Business Assessment. You don&rsquo;t need to know what to ask.</p>
          <ol>
            <li>
              <b>Tell us four things.</b> What you do, how you sell, what you use, what worries you.
            </li>
            <li>
              <b>Connect one tool.</b> Read-only. Add others when you&rsquo;re ready.
            </li>
            <li>
              <b>Read your assessment.</b> Facts, likely causes and blind spots, each marked as what it is.
            </li>
          </ol>
          <Cta href="/signup" name="get_started" location="assessment">
            Get your assessment
          </Cta>
          <p className="small">Part of our first release. Create a free account to be ready for it.</p>
        </div>

        <article className="report">
          <header>
            <h3>Your ModelCorp Business Assessment</h3>
            <p>{sampleBusiness}, sample report</p>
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
            <p>Reopen three estimates this week. It&rsquo;s the smallest step with the most to gain.</p>
          </footer>
        </article>
      </div>
    </section>
  );
}
