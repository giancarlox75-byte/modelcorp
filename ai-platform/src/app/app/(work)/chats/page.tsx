import Link from "next/link";
import { db, must, requireAccount } from "@/lib/platform/db";
import { day } from "@/lib/platform/format";

export const metadata = { title: "Chats" };
const PAGE = 100;

export default async function Chats({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { account } = await requireAccount();
  const q = String((await searchParams).q ?? "").slice(0, 100);
  let find = db().from("chats").select("id, title, updated_at").eq("account_id", account.id);
  for (const word of q.split(/\s+/).filter(Boolean).slice(0, 6)) find = find.ilike("title", `%${word.replace(/[\\%_*]/g, "\\$&")}%`);
  const list = await must(find.order("updated_at", { ascending: false }).limit(PAGE));
  return (
    <div className="app-page">
      <h1>Chats</h1>
      <form className="inline search" role="search">
        <div className="field">
          <label htmlFor="q">Search by name</label>
          <input id="q" name="q" type="search" defaultValue={q} maxLength={100} />
        </div>
        <button className="btn btn-line btn-sm">Search</button>
      </form>
      {list.length ? (
        <ul className="list split-gap-sm">
          {list.map((c) => (
            <li key={c.id}>
              <Link href={`/app/c/${c.id}`}>
                <b>{c.title}</b>
                <span>{day(c.updated_at)}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">{q ? "No chat has that name." : "No chats yet."}</p>
      )}
      {list.length === PAGE && <p className="empty">Showing the latest {PAGE}. Search to find others.</p>}
    </div>
  );
}
