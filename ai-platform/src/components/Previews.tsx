import { AgentsTable } from "./Agents";

/** Interface studies for each module. All names and figures are samples. */

const Rows = ({ rows, dashed }: { rows: [string, string][]; dashed?: boolean }) => (
  <div className={`pv pv-rows${dashed ? " pv-dashed" : ""}`}>
    {rows.map(([a, b]) => (
      <p key={a}>
        <b>{a}</b>
        <span>{b}</span>
      </p>
    ))}
  </div>
);

const Intelligence = () => (
  <div className="pv pv-chat">
    <p className="pv-you">Why did we make less on the Ortiz kitchen than we quoted?</p>
    <div className="pv-reply">
      <p>Two things. Disposal cost $330 more than planned, and the tile went in twice.</p>
      <dl>
        <div>
          <dt>Read</dt>
          <dd>The estimate, 14 invoices, 6 emails with the tile supplier</dd>
        </div>
        <div>
          <dt>Not sure</dt>
          <dd>Who asked for the second tile order. It was agreed by phone.</dd>
        </div>
        <div>
          <dt>Suggest</dt>
          <dd>Give disposal its own line in every new estimate.</dd>
        </div>
      </dl>
    </div>
  </div>
);

const Connect = () => (
  <div className="pv pv-connect">
    <table>
      <thead>
        <tr>
          <th scope="col">Tool</th>
          <th scope="col">Can read</th>
          <th scope="col">Can change</th>
        </tr>
      </thead>
      <tbody>
        {[
          ["Accounting", "Customers, estimates, invoices", "Nothing"],
          ["Email", "Threads with customers", "Sends what you approve"],
          ["Calendar", "Free times", "Books what you approve"],
          ["Job software", "Not connected", "Not connected"],
        ].map((r) => (
          <tr key={r[0]}>
            {r.map((c, i) => (
              <td key={i}>{c}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <p>No connections are available yet. Each one will be named here on the day it works.</p>
  </div>
);

export const previews: Record<string, () => React.ReactNode> = {
  "business-intelligence": () => (
    <Rows
      rows={[
        ["Verified", "11 estimates have had no follow-up since October."],
        ["Why it matters", "Three match the jobs that earn you the most."],
        ["Can't see", "Whether they have hired someone else."],
        ["Next step", "Reopen the best three."],
      ]}
    />
  ),
  intelligence: Intelligence,
  execution: () => (
    <Rows
      rows={[
        ["You approved", "Three notes to clients with open estimates."],
        ["Expected", "One conversation reopened."],
        ["Happened", "Two replied. One booked a March start."],
        ["Do it again?", "Yes. On every estimate, at day four."],
      ]}
    />
  ),
  agents: () => <AgentsTable />,
  connect: Connect,
  research: () => (
    <Rows
      rows={[
        ["Found", "A local firm now sells bathrooms at a fixed price."],
        ["Source", "Their public price page, read December 4."],
        ["Confidence", "High on the prices. Low on how many they sell."],
        ["So what", "Two of your clients have already mentioned it."],
      ]}
    />
  ),
  studio: () => (
    <Rows
      dashed
      rows={[
        ["The finding", "People choose you after seeing finished kitchens."],
        ["The page", "Your three best, with what each one really cost."],
        ["The check", "Did it bring better inquiries within a month?"],
      ]}
    />
  ),
  workspace: () => (
    <Rows
      dashed
      rows={[
        ["Decided", "No basements under a 25% margin."],
        ["By", "You, after the fall review."],
        ["Applies to", "Every new estimate, and every agent that reads one."],
      ]}
    />
  ),
  exchange: () => (
    <Rows
      dashed
      rows={[
        ["Roofing crew check", "From someone who ran one."],
        ["Grant calendar", "From a charity director."],
        ["Your trade", "From you, perhaps."],
      ]}
    />
  ),
};
