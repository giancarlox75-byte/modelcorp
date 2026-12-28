import Link from "next/link";
import { db, must, requireAccount } from "@/lib/platform/db";
import { moment } from "@/lib/platform/format";

export const metadata = { title: "Activity" };

const words: Record<string, [string, string]> = { done: ["Done", "available"], approved: ["Approved by you", "available"], declined: ["Declined by you", "vision"], blocked: ["Skipped", "planned"], failed: ["Failed", "vision"] };

export default async function Activity({ searchParams }: { searchParams: Promise<{ before?: string }> }) {
  const { account } = await requireAccount();
  const before = Number((await searchParams).before);
  let q = db().from("activity").select("id, chat_id, action, detail, outcome, created_at").eq("account_id", account.id).order("id", { ascending: false }).limit(50);
  if (Number.isSafeInteger(before) && before > 0) q = q.lt("id", before);
  const rows = await must(q);
  return (
    <div className="app-page">
      <h1>Activity</h1>
      <p className="lead">Everything ModelCorp did in this workspace, and every decision you made.</p>
      {rows.length ? (
        <ol className="acts">
          {rows.map((a) => (
            <li key={a.id}>
              <span className="status">
                <i className={`mark mark-${words[a.outcome][1]}`} aria-hidden />
                {words[a.outcome][0]}
              </span>
              <div>
                <b>{a.chat_id ? <Link href={`/app/c/${a.chat_id}`}>{a.action}</Link> : a.action}</b>
                {a.detail && a.detail !== "{}" && <p>{a.detail}</p>}
              </div>
              <time dateTime={a.created_at}>{moment(a.created_at)}</time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="empty">Nothing yet. Actions show up here as they happen.</p>
      )}
      {rows.length === 50 && (
        <Link className="textlink" href={`/app/activity?before=${rows.at(-1)!.id}`}>
          Older activity
        </Link>
      )}
    </div>
  );
}
