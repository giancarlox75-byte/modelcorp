import Link from "next/link";
import { Form, Submit } from "@/components/app/Forms";
import { createProject } from "@/lib/platform/actions";
import { db, must, requireAccount } from "@/lib/platform/db";

export const metadata = { title: "Projects" };

export default async function Projects() {
  const { account } = await requireAccount();
  const projects = await must(db().from("projects").select("id, name, goal").eq("account_id", account.id).order("created_at", { ascending: false }));
  return (
    <div className="app-page">
      <h1>Projects</h1>
      <p className="lead">A project keeps its goal, chats, documents and memory together, so you never explain it twice.</p>
      <ul className="list">
        {projects.map((p) => (
          <li key={p.id}>
            <Link href={`/app/projects/${p.id}`}>
              <b>{p.name}</b>
              <span>{p.goal}</span>
            </Link>
          </li>
        ))}
      </ul>
      <Form action={createProject} className="stack">
        <h2>{projects.length ? "Start another project" : "Start your first project"}</h2>
        <div className="field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" required maxLength={80} />
        </div>
        <div className="field">
          <label htmlFor="goal">What does success look like? (optional)</label>
          <textarea id="goal" name="goal" rows={3} maxLength={1000} />
        </div>
        <Submit kind="solid">Create project</Submit>
      </Form>
    </div>
  );
}
