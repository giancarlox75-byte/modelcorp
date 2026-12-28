import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Copy, Download } from "@/components/app/Forms";
import { Md } from "@/components/app/Md";
import { remove } from "@/lib/platform/actions";
import { db, must, requireAccount } from "@/lib/platform/db";
import { day } from "@/lib/platform/format";

export const metadata = { title: "Document" };

export default async function Doc({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  const d = z.uuid().safeParse(id).success ? await must(db().from("documents").select("*").eq("account_id", account.id).eq("id", id).maybeSingle()) : null;
  if (!d) notFound();
  const web = d.kind === "website";
  const file = d.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "document";
  return (
    <div className="app-page app-doc">
      <div className="doc-head">
        <div>
          <h1>{d.title}</h1>
          <p>
            Version {d.version}, {day(d.updated_at)}
          </p>
        </div>
        <div className="btns">
          <Copy text={d.content} />
          <Download name={`${file}.${web ? "html" : "md"}`} text={d.content} type={web ? "text/html" : "text/markdown"} />
        </div>
      </div>
      {web ? (
        // No permissions at all: scripts in a generated page can't run or reach the app.
        <iframe sandbox="" srcDoc={d.content} title={d.title} className="doc-frame" />
      ) : (
        <article className="doc white">
          <Md>{d.content}</Md>
        </article>
      )}
      {web && <p className="empty">This is a preview. ModelCorp doesn&rsquo;t publish websites yet: download the file and upload it to any web host.</p>}
      <div className="doc-foot">
        {d.chat_id && (
          <Link href={`/app/c/${d.chat_id}`} className="textlink">
            Ask for changes in its chat
          </Link>
        )}
        <Confirm action={remove} fields={{ table: "documents", id }} sure="Delete this for good?">
          Delete
        </Confirm>
      </div>
    </div>
  );
}
