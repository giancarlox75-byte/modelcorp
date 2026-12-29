import { offered } from "@/config/connectors";
import { Logo } from "./Logo";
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
    <p className="pv-you">Why did we earn less on the Ortiz table than we quoted?</p>
    <div className="pv-reply">
      <p>Two things. Delivery cost $80 more than planned, and the top was made twice.</p>
      <dl>
        <div>
          <dt>Read</dt>
          <dd>The quote, 14 receipts, 6 emails with the timber yard</dd>
        </div>
        <div>
          <dt>Not sure</dt>
          <dd>Who asked for the second top. It was agreed by phone.</dd>
        </div>
        <div>
          <dt>Suggest</dt>
          <dd>Give delivery its own line in every new quote.</dd>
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
          <th scope="col">App</th>
          <th scope="col">What it can do</th>
        </tr>
      </thead>
      <tbody>
        {offered.map((c) => (
          <tr key={c.id}>
            <td>
              <span className="with-logo">
                <Logo id={c.id} small />
                {c.name}
              </span>
            </td>
            <td>{c.can.join(". ")}.</td>
          </tr>
        ))}
        <tr>
          <td>Your own</td>
          <td>Any service that supports MCP. It asks before every action.</td>
        </tr>
      </tbody>
    </table>
  </div>
);

export const previews: Record<string, () => React.ReactNode> = {
  "business-intelligence": () => (
    <Rows
      rows={[
        ["Verified", "11 quotes have had no follow-up since October."],
        ["Why it matters", "Three are for the pieces that earn you the most."],
        ["Can't see", "Whether they have bought elsewhere."],
        ["Next step", "Write to the best three. Shall I draft them?"],
      ]}
    />
  ),
  intelligence: Intelligence,
  execution: () => (
    <Rows
      rows={[
        ["Wants to", "Send an email from your address."],
        ["To", "bell@example.com"],
        ["Says", "I can deliver the week of March 9. Would you like me to hold it?"],
        ["You", "Approve, or decline. Nothing happens until you do."],
      ]}
    />
  ),
  office: () => (
    <Rows
      rows={[
        ["9:02", "Ana Ortiz writes through the website. She's added as a lead."],
        ["9:03", "Quote 0012 is drafted: two oak shelves, $480."],
        ["9:10", "You approve it. She gets a private link."],
        ["Tuesday", "She accepts. The invoice is ready to check."],
        ["Friday", "Paid. $480 is added to this month."],
      ]}
    />
  ),
  agents: () => <AgentsTable />,
  connect: Connect,
  research: () => (
    <Rows
      rows={[
        ["Found", "A local maker now sells tables at a fixed price."],
        ["Source", "Their public price page, read December 4."],
        ["Confidence", "High on the prices. Low on how many they sell."],
        ["So what", "Say “delivered” on every quote. Don't match the price."],
      ]}
    />
  ),
  studio: () => (
    <Rows
      rows={[
        ["You asked", "A one-page website for a new shelf."],
        ["You get", "A finished page to preview and download."],
        ["Missing", "[Your delivery time], marked where it belongs."],
        ["Change it", "“Make the photographs bigger and lead with the price.”"],
      ]}
    />
  ),
  workspace: () => (
    <Rows
      rows={[
        ["Project", "Spring launch"],
        ["Goal", "Forty shelves sold by the end of May."],
        ["Remembers", "No discounts. Deliveries on Thursdays only."],
        ["Holds", "6 chats, 4 documents, 1 routine."],
      ]}
    />
  ),
  exchange: () => (
    <Rows
      dashed
      rows={[
        ["Bakery costing", "From someone who ran one."],
        ["Grant calendar", "From a charity director."],
        ["Your trade", "From you, perhaps."],
      ]}
    />
  ),
};
