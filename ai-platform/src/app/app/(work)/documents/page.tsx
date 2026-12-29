import Link from "next/link";
import { db, must, requireAccount } from "@/lib/platform/db";
import { AddFiles } from "@/components/app/Upload";
import { Confirm } from "@/components/app/Forms";
import { removeRecord } from "@/lib/platform/business-actions";
import type { StoredFile } from "@/lib/platform/files";
import { day } from "@/lib/platform/format";

export const metadata = { title: "Documents" };

export default async function Documents() {
  const { account } = await requireAccount();
  const [files, sites, docs] = await Promise.all([
    must(db().from("files").select("id, name, type, size, made, created_at").eq("account_id", account.id).order("created_at", { ascending: false }).limit(200)) as Promise<StoredFile[]>,
    must(db().from("sites").select("document_id").eq("account_id", account.id)),
    must(db().from("documents").select("id, title, kind, updated_at").eq("account_id", account.id).order("updated_at", { ascending: false }).limit(200)),
  ]);
  const live = new Set(sites.map((s) => s.document_id));
  const size = (n: number) => (n < 1e6 ? `${Math.ceil(n / 1e3)} KB` : `${(n / 1e6).toFixed(1)} MB`);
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
                  {live.has(d.id) ? `Live ${d.kind}` : d.kind}, {day(d.updated_at)}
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
      <h2>Files</h2>
      <p className="empty">Files you attached or added, and pictures ModelCorp made. It can use them in any chat, and in your websites.</p>
      {files.length > 0 && (
        <ul className="plain">
          {files.map((f) => (
            <li key={f.id}>
              <span>
                <a href={`/api/files/${f.id}`} className="textlink" target="_blank" rel="noopener">
                  {f.name}
                </a>
                <span className="task-notes">
                  {size(f.size)}, {day(f.created_at)}
                </span>
              </span>
              <Confirm action={removeRecord} fields={{ table: "files", id: f.id }} sure="Delete this file? It also disappears from any website using it.">
                Delete
              </Confirm>
            </li>
          ))}
        </ul>
      )}
      <AddFiles />
    </div>
  );
}
