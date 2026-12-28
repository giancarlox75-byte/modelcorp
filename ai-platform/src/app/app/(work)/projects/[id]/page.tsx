import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Submit } from "@/components/app/Forms";
import { remove, saveProject } from "@/lib/platform/actions";
import { db, must, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "Project" };

export default async function Project({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const mine = (t: string, cols: string) => db().from(t).select(cols).eq("account_id", account.id);
  const [project, chats, docs, memories] = await Promise.all([
    must(db().from("projects").select("id, name, goal").eq("account_id", account.id).eq("id", id).maybeSingle()),
    must(mine("chats", "id, title").eq("project_id", id).order("updated_at", { ascending: false }).limit(50).returns<{ id: string; title: string }[]>()),
    must(mine("documents", "id, title, kind").eq("project_id", id).order("updated_at", { ascending: false }).limit(50).returns<{ id: string; title: string; kind: string }[]>()),
    must(mine("memories", "id, content").eq("project_id", id).order("created_at").returns<{ id: string; content: string }[]>()),
  ]);
  if (!project) notFound();
  return (
    <div className="app-page">
      <h1>{project.name}</h1>
      <div className="btns">
        <Link href={`/app?project=${id}`} className="btn btn-solid btn-sm">
          New chat in this project
        </Link>
      </div>
      <h2>Chats</h2>
      {chats.length ? (
        <ul className="list">
          {chats.map((c) => (
            <li key={c.id}>
              <Link href={`/app/c/${c.id}`}>
                <b>{c.title}</b>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">No chats in this project yet.</p>
      )}
      <h2>Documents</h2>
      {docs.length ? (
        <ul className="list">
          {docs.map((d) => (
            <li key={d.id}>
              <Link href={`/app/documents/${d.id}`}>
                <b>{d.title}</b>
                <span>{d.kind}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">Plans, reports and websites made in this project are kept here.</p>
      )}
      {memories.length > 0 && (
        <>
          <h2>What ModelCorp remembers here</h2>
          <ul className="plain">
            {memories.map((m) => (
              <li key={m.id}>
                <span>{m.content}</span>
                <Confirm action={remove} fields={{ table: "memories", id: m.id }} sure="Forget this?">
                  Forget
                </Confirm>
              </li>
            ))}
          </ul>
        </>
      )}
      <form action={saveProject} className="stack">
        <h2>Details</h2>
        <input type="hidden" name="id" value={id} />
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" defaultValue={project.name} required maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="goal">Goal</label>
          <textarea id="goal" name="goal" rows={3} defaultValue={project.goal} maxLength={1000} />
        </div>
        <Submit>Save</Submit>
      </form>
      <Confirm action={remove} fields={{ table: "projects", id }} sure="Delete the project and what it remembers? Its chats and documents are kept.">
        Delete project
      </Confirm>
    </div>
  );
}
