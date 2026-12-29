import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Confirm, Copy, Download, Form, Print, Submit } from "@/components/app/Forms";
import { AppFrame } from "@/components/app/AppFrame";
import { Slides } from "@/components/app/Slides";
import { withBridge } from "@/lib/platform/app-page";
import { Md } from "@/components/app/Md";
import { remove } from "@/lib/platform/actions";
import { editDocument, publishSite, removeDomain, restoreVersion, setDomain, unpublish } from "@/lib/platform/business-actions";
import { previewPage, siteLink, toSlug, type Site } from "@/lib/platform/sites";
import { setup } from "@/lib/platform/env";
import { db, must, requireAccount } from "@/lib/platform/db";
import { day } from "@/lib/platform/format";
import { records } from "@/lib/platform/domains";
import { getPlan } from "@/config/plans";

export const metadata = { title: "Document" };

export default async function Doc({ params }: { params: Promise<{ id: string }> }) {
  const { account } = await requireAccount();
  const { id } = await params;
  const d = z.uuid().safeParse(id).success ? await must(db().from("documents").select("*").eq("account_id", account.id).eq("id", id).maybeSingle()) : null;
  if (!d) notFound();
  const app = d.kind === "app";
  const web = d.kind === "website" || app;
  const what = app ? "app" : "website";
  const [site, versions, preview] = await Promise.all([
    web ? (must(db().from("sites").select("slug, html, views, blocked, updated_at, domain, domain_owned, domain_ready").eq("account_id", account.id).eq("document_id", id).maybeSingle()) as Promise<(Site & { html: string; domain: string | null; domain_owned: boolean; domain_ready: boolean }) | null>) : null,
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
      {app ? (
        <AppFrame id={id} title={d.title} html={withBridge(preview)} />
      ) : d.kind === "presentation" ? (
        <Slides>{d.content}</Slides>
      ) : web ? (
        // No permissions at all: scripts in a generated page can't run or reach the app.
        <iframe sandbox="" srcDoc={preview} title={d.title} className="doc-frame" />
      ) : (
        <article className="doc white">
          <Md>{d.content}</Md>
        </article>
      )}
      {web && (
        <section className="no-print">
          <h2>{site ? `Your ${what} is online` : "Put it online"}</h2>
          {site?.blocked ? (
            <p className="notice">This {what} was taken down because it breaks our terms.</p>
          ) : (
            <>
              {site && (
                <p className="empty">
                  <a href={siteLink(site.slug)} target="_blank" rel="noopener" className="textlink">
                    {siteLink(site.slug)}
                  </a>
                  <br />
                  Opened {site.views.toLocaleString("en-US")} {site.views === 1 ? "time" : "times"}. {site.html === d.content ? "It matches this version." : "You've changed it since. Update it to put the changes online."}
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
                {app ? "Anyone with the link can use it. What visitors save stays in their own browser, and never mixes with what you saved here. If it has a contact form, messages" : "Messages from its contact form"} become customers and tasks here{setup().email ? ", and we email you" : ""}.{account.plan === "starter" && " On Starter, a small line at the bottom says it was made with ModelCorp."}
              </p>
              {site && setup().domains && (
                <div className="domain">
                  <h3>Your own domain</h3>
                  {!getPlan(account.plan)!.limits.domains ? (
                    <p className="empty">Use an address like www.your-business.com on the Pro and Business plans.{site.domain && ` ${site.domain} sends visitors to the address above until then.`}</p>
                  ) : site.domain_ready ? (
                    <p>
                      <a href={`https://${site.domain}`} target="_blank" rel="noopener" className="textlink">
                        {site.domain}
                      </a>{" "}
                      shows this {what}.
                    </p>
                  ) : site.domain ? (
                    <>
                      <p>Sign in where you bought {site.domain}, open its DNS settings and add these two records. Then come back and check.</p>
                      <div className="md-table" tabIndex={0} role="region" aria-label="DNS records">
                        <table>
                          <thead>
                            <tr>
                              <th scope="col">Type</th>
                              <th scope="col">Name</th>
                              <th scope="col">Value</th>
                            </tr>
                          </thead>
                          <tbody>
                            {records(account.id, site.domain).map((r) => (
                              <tr key={r.type}>
                                <td>{r.type}</td>
                                <td>{r.name}</td>
                                <td>{r.value}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="empty">Some sites add your domain to the name by themselves. Then type only the part before it. If a CNAME isn&rsquo;t allowed, use a name with www in front.</p>
                      <Form action={setDomain}>
                        <input type="hidden" name="id" value={id} />
                        <input type="hidden" name="do" value="check" />
                        <Submit kind="solid" wait="Checking">
                          Check the records
                        </Submit>
                      </Form>
                    </>
                  ) : (
                    <Form action={setDomain} className="inline">
                      <input type="hidden" name="id" value={id} />
                      <input type="hidden" name="do" value="ask" />
                      <div className="field">
                        <label htmlFor="domain">A domain you own, such as www.your-business.com</label>
                        <input id="domain" name="domain" required maxLength={200} autoCapitalize="none" spellCheck={false} />
                      </div>
                      <Submit>Use this domain</Submit>
                    </Form>
                  )}
                  {site.domain && (
                    <Confirm action={removeDomain} fields={{ id }} sure={`Stop using ${site.domain}?`}>
                      Remove domain
                    </Confirm>
                  )}
                </div>
              )}
              {site && (
                <Confirm action={unpublish} fields={{ id }} sure={`Take the ${what} offline?`}>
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
        <Confirm action={remove} fields={{ table: "documents", id }} sure={site ? `Delete this and take the ${what} offline?` : "Delete this for good?"}>
          Delete
        </Confirm>
      </div>
    </div>
  );
}
