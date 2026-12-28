import Link from "next/link";
import { db, must, requireAccount } from "@/lib/platform/db";
import { day } from "@/lib/platform/format";

export const metadata = { title: "Documents" };

export default async function Documents() {
  const { account } = await requireAccount();
  const docs = await must(db().from("documents").select("id, title, kind, updated_at").eq("account_id", account.id).order("updated_at", { ascending: false }).limit(200));
  return (
    <div className="app-page">
      <h1>Documents</h1>
      <p className="lead">Finished work from your chats. Open one to read, copy or download it, or ask for changes in the chat.</p>
      {docs.length ? (
        <ul className="list">
          {docs.map((d) => (
            <li key={d.id}>
              <Link href={`/app/documents/${d.id}`}>
                <b>{d.title}</b>
                <span>
                  {d.kind}, {day(d.updated_at)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          Nothing here yet. <Link href="/app" className="textlink">Ask for a plan, a report or a website</Link>.
        </p>
      )}
    </div>
  );
}
