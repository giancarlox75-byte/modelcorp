import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Copy, Download, Form, Print, Submit } from "@/components/app/Forms";
import { Md } from "@/components/app/Md";
import { remove } from "@/lib/platform/actions";
import { editDocument, publishSite, restoreVersion, unpublish } from "@/lib/platform/business-actions";
import { previewPage, siteLink, toSlug, type Site } from "@/lib/platform/sites";
import { setup } from "@/lib/platform/env";
import { db, must, requireAccount } from "@/lib/platform/db";
import { day } from "@/lib/platform/format";

export const metadata = { title: "Document" };

export default async function Doc({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  const d = z.uuid().safeParse(id).success ? await must(db().from("documents").select("*").eq("account_id", account.id).eq("id", id).maybeSingle()) : null;
  if (!d) notFound();
  const web = d.kind === "website";
  const [site, versions, preview] = await Promise.all([
    web ? (must(db().from("sites").select("slug, html, views, blocked, updated_at").eq("account_id", account.id).eq("document_id", id).maybeSingle()) as Promise<(Site & { html: string }) | null>) : null,
    must(db().from("document_versions").select("version, created_at").eq("account_id", account.id).eq("document_id", id).order("version", { ascending: false })),
    web ? previewPage(account.id, d.content) : "",
  ]);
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
        <div className="btns no-print">
          <Copy text={d.content} />
          {!web && <Print />}
          <Download name={`${file}.${web ? "html" : "md"}`} text={d.content} type={web ? "text/html" : "text/markdown"} />
        </div>
      </div>
      {web ? (
        // No permissions at all: scripts in a generated page can't run or reach the app.
        <iframe sandbox="" srcDoc={preview} title={d.title} className="doc-frame" />
      ) : (
        <article className="doc white">
          <Md>{d.content}</Md>
        </article>
      )}
      {web && (
        <section className="no-print">
          <h2>{site ? "Your website is online" : "Put it online"}</h2>
          {site?.blocked ? (
            <p className="notice">This website was taken down because it breaks our terms.</p>
          ) : (
            <>
              {site && (
                <p className="empty">
                  <a href={siteLink(site.slug)} target="_blank" rel="noopener" className="textlink">
                    {siteLink(site.slug)}
                  </a>
                  <br />
                  Opened {site.views.toLocaleString("en-US")} {site.views === 1 ? "time" : "times"}. {site.html === d.content ? "It matches this version." : "You've changed the website since. Update it to put the changes online."}
                </p>
              )}
              <Form action={publishSite} className="inline">
                <input type="hidden" name="id" value={id} />
                <div className="field">
                  <label htmlFor="address">Address, after {siteLink("")}</label>
                  <input id="address" name="address" required minLength={3} maxLength={48} defaultValue={site?.slug ?? toSlug(d.title)} />
                </div>
                <Submit kind="solid" wait="Publishing">
                  {site ? "Update" : "Put online"}
                </Submit>
              </Form>
              <p className="empty">
                Messages from its contact form become customers and tasks here{setup().email ? ", and we email you" : ""}.{account.plan === "starter" && " On Starter, a small line at the bottom says it was made with ModelCorp."}
              </p>
              {site && (
                <Confirm action={unpublish} fields={{ id }} sure="Take the website offline?">
                  Take offline
                </Confirm>
              )}
            </>
          )}
        </section>
      )}
      <details className="custom no-print">
        <summary>Edit it yourself</summary>
        <Form action={editDocument} className="stack wide" key={d.version}>
          <input type="hidden" name="id" value={id} />
          <div className="field">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" required maxLength={120} defaultValue={d.title} />
          </div>
          <div className="field">
            <label htmlFor="content">{web ? "HTML" : "Text"}</label>
            <textarea id="content" name="content" rows={18} required maxLength={200000} defaultValue={d.content} className={web ? "code" : undefined} />
          </div>
          <Submit>Save</Submit>
        </Form>
      </details>
      {versions.length > 0 && (
        <details className="custom no-print">
          <summary>Earlier versions</summary>
          <ul className="plain">
            {versions.map((v) => (
              <li key={v.version}>
                <span>
                  Version {v.version}, {day(v.created_at)}
                </span>
                <Confirm action={restoreVersion} fields={{ id, version: String(v.version) }} sure="Bring this version back? The current one is kept in this list.">
                  Bring back
                </Confirm>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="doc-foot no-print">
        {d.chat_id && (
          <Link href={`/app/c/${d.chat_id}`} className="textlink">
            Ask for changes in its chat
          </Link>
        )}
        <Confirm action={remove} fields={{ table: "documents", id }} sure={site ? "Delete this and take the website offline?" : "Delete this for good?"}>
          Delete
        </Confirm>
      </div>
    </div>
  );
}
