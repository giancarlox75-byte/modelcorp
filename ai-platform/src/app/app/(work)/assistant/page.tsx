import Link from "next/link";
import { Copy, Form, Submit } from "@/components/app/Forms";
import { HoursFields } from "@/components/app/HoursFields";
import { timings, tones } from "@/config/assistant";
import { cash } from "@/config/money";
import { getTrade } from "@/config/trades";
import { assistCode, assistLink, assistantOf, assistFunnel, assistReport, works } from "@/lib/platform/assistant";
import { saveAssistant } from "@/lib/platform/assistant-actions";
import { canAutomate } from "@/lib/platform/automation";
import { requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { moment } from "@/lib/platform/format";

export const metadata = { title: "Assistant" };

export default async function AssistantPage() {
  const { account, role } = await requireAccount();
  const [s, r, f] = await Promise.all([assistantOf(account.id), assistReport(account.id), assistFunnel(account.id)]);
  const trade = s ? undefined : getTrade(account.trade)?.leads;
  const live = s && works(account, s);
  const paid = canAutomate(account);
  // What they already told us is a start, so the box isn't empty.
  const known = [account.goals, ...Object.values(account.profile)].filter(Boolean).join("\n");
  const sites = s?.websites.filter((w) => !w.startsWith("www.")).join(", ");
  return (
    <div className="app-page">
      <h1>Assistant</h1>
      <p className="lead">It talks with people on your website, finds out what they need, and brings you leads and bookings.</p>
      {s?.blocked && <p className="notice">Your assistant was taken down because it breaks our terms.</p>}
      {live && r.talks.length === 0 && <p className="notice">It&rsquo;s on. The first conversations will show here.</p>}
      {r.talks.length > 0 && (
        <>
          <dl className="stats">
            {[
              ["Conversations, 30 days", r.talks.length],
              ["Leads", r.leads],
              ["Booked", r.booked],
            ].map(([l, v]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {f.waiting > 0 && (
            <p className="notice">
              {f.waiting === 1 ? "1 lead is" : `${f.waiting} leads are`} waiting for your answer. <Link href="/app/today" className="textlink">Open Today</Link>
            </p>
          )}
          {f.people > 0 && (
            <>
              <h2>What became of them</h2>
              <ul className="plain">
                {(
                  [
                    ["New people it brought you, last 90 days", f.people],
                    ["Booked a time", f.booked],
                    ["Got a quote or an invoice", f.quoted],
                    ["Said yes or paid", f.won],
                    ["Paid so far", cash(f.paid_cents, account.currency)],
                  ] as const
                ).map(([l, v]) => (
                  <li key={l}>
                    <span>{l}</span>
                    <b>{v}</b>
                  </li>
                ))}
              </ul>
              <p className="empty">Counted from your customer list, quotes and invoices. Work you record somewhere else isn&rsquo;t in here.</p>
            </>
          )}
          <h2>Conversations</h2>
          <ul className="list">
            {r.talks.slice(0, 30).map((t) => (
              <li key={t.id}>
                <Link href={`/app/assistant/${t.id}`}>
                  <b>{t.contacts?.name ?? "A visitor"}</b>
                  <span>
                    {[t.outcome === "booked" ? "Booked" : t.outcome === "lead" ? "Lead" : "", t.urgent && "Urgent", t.needs_person && "Wants a person", timings[t.timing], (t.wants || t.messages.find((m) => m.role === "user")?.text || "").slice(0, 90), moment(t.last_at)].filter(Boolean).join(", ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {r.gaps.length > 0 && (
        <>
          <h2>It couldn&rsquo;t answer these</h2>
          <p className="empty">Add the answers under &ldquo;What it should know&rdquo;, and it will know next time.</p>
          <ul>
            {r.gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
        </>
      )}

      <h2 id="setup">Set it up</h2>
      {!paid && (
        <p className="empty">
          You can set it up and try it now. It answers your visitors on Pro and Business. <Link href="/app/settings#plan" className="textlink">See plans</Link>
        </p>
      )}
      {role === "owner" ? (
        <Form action={saveAssistant} className="stack">
          <label className="tick">
            <input type="checkbox" name="is_on" defaultChecked={s?.is_on} disabled={!paid && !s?.is_on} />
            Answer my visitors
          </label>
          <div className="field">
            <label htmlFor="about">What it should know</label>
            <textarea id="about" name="about" rows={10} maxLength={12000} defaultValue={s?.about ?? known} placeholder={"What you do and where. Prices. Opening hours. Common questions and their answers."} />
            <p className="hint">It only tells people what&rsquo;s written here, and the services in Bookings. Leave out anything private.</p>
          </div>
          <div className="field">
            <label htmlFor="ask_for">What to find out from a lead</label>
            <textarea id="ask_for" name="ask_for" rows={3} maxLength={1000} defaultValue={s?.ask_for ?? trade?.[0]} placeholder="Size of the home, how soon, and the address" />
          </div>
          <div className="field">
            <label htmlFor="hand_over">Always pass these to me</label>
            <textarea id="hand_over" name="hand_over" rows={3} maxLength={1000} defaultValue={s?.hand_over ?? trade?.[1]} placeholder="Jobs over $5,000, insurance claims, anything about a past job" />
            <p className="hint">Complaints, discounts and people who ask for a person always come to you.</p>
          </div>
          <div className="pair">
            <div className="field">
              <label htmlFor="urgent_phone">Phone for urgent calls (optional)</label>
              <input id="urgent_phone" name="urgent_phone" type="tel" maxLength={40} defaultValue={s?.urgent_phone} />
              <p className="hint">It gives this number to people who can&rsquo;t wait.</p>
            </div>
            <div className="field">
              <label htmlFor="reply_time">How soon you get back to people (optional)</label>
              <input id="reply_time" name="reply_time" maxLength={120} defaultValue={s?.reply_time} placeholder="The same day" />
              <p className="hint">It promises only what you write here.</p>
            </div>
            <div className="field">
              <label htmlFor="tone">How it sounds</label>
              <select id="tone" name="tone" defaultValue={s?.tone ?? "warm"}>
                {Object.entries(tones).map(([k, [l]]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="answers">When it answers</label>
              <select id="answers" name="answers" defaultValue={s?.answers ?? "always"}>
                <option value="always">Day and night</option>
                <option value="closed">Only when we&rsquo;re closed</option>
              </select>
              <p className="hint">While you&rsquo;re open, people can leave a message instead.</p>
            </div>
          </div>
          <HoursFields hours={s?.hours ?? (account.booking_slug ? account.booking_hours : {})} legend="Your opening hours. It tells people when you're open." />
          <div className="pair">
            <div className="field">
              <label htmlFor="name">Name at the top</label>
              <input id="name" name="name" maxLength={80} defaultValue={s?.name || account.name} />
            </div>
            <div className="field">
              <label htmlFor="greeting">First words</label>
              <input id="greeting" name="greeting" maxLength={300} defaultValue={s?.greeting} placeholder="Hi! What can I help you with?" />
            </div>
            <div className="field">
              <label htmlFor="color">Colour</label>
              <input id="color" name="color" type="color" defaultValue={s?.color ?? "#1f6feb"} />
            </div>
            <div className="field">
              <label htmlFor="monthly_credits">Most credits a month</label>
              <input id="monthly_credits" name="monthly_credits" inputMode="numeric" required defaultValue={s?.monthly_credits ?? 300} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="websites">Your website</label>
            <input id="websites" name="websites" maxLength={1000} defaultValue={sites} placeholder="www.your-business.com" />
            <p className="hint">The chat only opens on the sites you name here, so nobody else can use it.</p>
          </div>
          <label className="tick">
            <input type="checkbox" name="on_sites" defaultChecked={s?.on_sites ?? true} />
            Also add a link to it on websites I made with ModelCorp
          </label>
          <Submit kind="solid">Save</Submit>
        </Form>
      ) : (
        <p className="empty">Only the owner can change the assistant.</p>
      )}
      {s && !s.blocked && (
        <>
          <h2>Try it</h2>
          {setup().ai ? (
            <iframe src={`/assist/${s.key}`} title="Your assistant" className="assist-try" />
          ) : (
            <p className="empty">The AI isn&rsquo;t connected yet, so it can&rsquo;t answer.</p>
          )}
          <h2>Put it to work</h2>
          <p>Paste this line into your website, just before the end of the page. In most website builders it goes under custom code.</p>
          <pre className="code-line">{assistCode(s.key)}</pre>
          <div className="btns">
            <Copy text={assistCode(s.key)}>Copy the code</Copy>
            <Copy text={assistLink(s.key)}>Copy its link</Copy>
          </div>
          <p className="empty">No website? Share the link in your profile, a message or a QR code.</p>
        </>
      )}
    </div>
  );
}
