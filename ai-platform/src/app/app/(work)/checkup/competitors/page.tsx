import Link from "next/link";
import { CheckupTabs } from "@/components/app/CheckupTabs";
import { Confirm, Form, Submit } from "@/components/app/Forms";
import { changeKinds, FIND_COMPETITORS, LOOK_NOW, WATCH } from "@/config/competitors";
import { addCompetitor, removeCompetitor } from "@/lib/platform/business-actions";
import { local } from "@/lib/platform/clock";
import { competitors } from "@/lib/platform/competitors";
import { requireAccount } from "@/lib/platform/db";
import { calendarDay } from "@/lib/platform/format";

export const metadata = { title: "Competitors" };

const ask = (s: string) => `/app?ask=${encodeURIComponent(s)}`;
const host = (u: string) => {
  try {
    return new URL(u).hostname.replace(/^www\./, "");
  } catch {
    return u;
  }
};

export default async function Competitors() {
  const { account } = await requireAccount();
  const { list, changes } = await competitors(account);
  const names = new Map(list.map((c) => [c.id, c.name]));
  return (
    <div className="app-page">
      <h1>Check-up</h1>
      <p className="lead">Who you compete with, and what changed on their public pages.</p>
      <CheckupTabs />
      <Link href={ask(list.length ? LOOK_NOW : FIND_COMPETITORS)} className="btn btn-solid btn-sm">
        {list.length ? "Look at them now" : "Find my competitors"}
      </Link>
      {list.length > 0 && (
        <Link href={ask(WATCH)} className="textlink checkup-again">
          Watch them every week
        </Link>
      )}
      <p className="empty">Looking uses credits, because the AI reads their pages.</p>

      {list.length > 0 && (
        <>
          <h2>What changed</h2>
          {changes.length ? (
            <ul className="findings">
              {changes.map((c) => (
                <li key={c.id}>
                  <span className="finding-tags">
                    {names.get(c.competitor_id)}, {changeKinds[c.kind].toLowerCase()}
                  </span>
                  <h3>{c.what}</h3>
                  {c.matters && <p>{c.matters}</p>}
                  <p>
                    Seen {calendarDay(c.seen_on)} on{" "}
                    <a href={c.link} target="_blank" rel="noopener noreferrer nofollow" className="textlink">
                      {host(c.link)}
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Nothing recorded yet.</p>
          )}
        </>
      )}

      <h2>Saved competitors</h2>
      {list.length ? (
        <ul className="plain">
          {list.map((c) => (
            <li key={c.id}>
              <span>
                <b>{c.name}</b>{" "}
                {c.website && (
                  <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="textlink">
                    {host(c.website)}
                  </a>
                )}
                {c.notes && <span className="task-notes">{c.notes}</span>}
                <span className="task-notes">{c.checked_at ? `Last looked at ${calendarDay(local(Date.parse(c.checked_at), account.timezone).day)}` : "Not looked at yet"}</span>
              </span>
              <Confirm action={removeCompetitor} fields={{ id: c.id }} sure="Remove it and its history?">
                Remove
              </Confirm>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">None yet. Let ModelCorp find them, or add one you know.</p>
      )}
      <Form action={addCompetitor} className="inline">
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required maxLength={120} />
        </div>
        <div className="field">
          <label htmlFor="website">Website, if you know it</label>
          <input id="website" name="website" maxLength={500} inputMode="url" />
        </div>
        <Submit>Add</Submit>
      </Form>
    </div>
  );
}
