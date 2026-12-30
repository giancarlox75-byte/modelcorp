import Link from "next/link";
import { Copy, Form, Submit } from "@/components/app/Forms";
import { timings } from "@/config/assistant";
import { assistCode, assistLink, assistantOf, assistReport, works } from "@/lib/platform/assistant";
import { saveAssistant } from "@/lib/platform/assistant-actions";
import { canAutomate } from "@/lib/platform/automation";
import { requireAccount } from "@/lib/platform/db";
import { setup } from "@/lib/platform/env";
import { moment } from "@/lib/platform/format";

export const metadata = { title: "Assistant" };

export default async function AssistantPage() {
  const { account, role } = await requireAccount();
  const [s, r] = await Promise.all([assistantOf(account.id), assistReport(account.id)]);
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
          <h2>Conversations</h2>
          <ul className="list">
            {r.talks.slice(0, 30).map((t) => (
              <li key={t.id}>
                <Link href={`/app/assistant/${t.id}`}>
                  <b>{t.contacts?.name ?? "A visitor"}</b>
                  <span>
                    {[t.outcome === "booked" ? "Booked" : t.outcome === "lead" ? "Lead" : "", t.needs_person && "Wants a person", timings[t.timing], (t.wants || t.messages.find((m) => m.role === "user")?.text || "").slice(0, 90), moment(t.last_at)].filter(Boolean).join(", ")}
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
            <textarea id="ask_for" name="ask_for" rows={3} maxLength={1000} defaultValue={s?.ask_for} placeholder="Size of the home, how soon, and the address" />
          </div>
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
