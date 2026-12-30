import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AgentsTable } from "@/components/Agents";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { previews } from "@/components/Previews";
import { Status } from "@/components/ui";
import { getModule, modules } from "@/config/platform";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => modules.map((m) => ({ slug: m.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = getModule((await params).slug);
  return m ? { title: m.name, description: m.summary, alternates: { canonical: `/platform/${m.slug}` } } : {};
}

export default async function ModulePage({ params }: Props) {
  const m = getModule((await params).slug);
  if (!m) notFound();
  const Preview = previews[m.slug];
  const next = modules[(modules.indexOf(m) + 1) % modules.length];
  return (
    <>
      <PageHead title={m.line} intro={m.summary}>
        <Status s={m.status} />
      </PageHead>
      <PageBody>
        {m.slug === "agents" ? (
          <>
            <h2>Eleven specialists. One chat in charge.</h2>
            <p style={{ margin: "20px 0 28px" }}>{m.why}</p>
            <AgentsTable />
          </>
        ) : (
          <div className="split">
            <div>
              <h2>{m.name}</h2>
              <p>{m.why}</p>
            </div>
            <Preview />
          </div>
        )}
        <div className="split split-gap">
          <div>
            <h2>{m.status === "available" ? "What it does" : "What it could do"}</h2>
            {m.status !== "available" && <p>None of this exists yet. We&rsquo;ll change this page when it does.</p>}
          </div>
          <dl className="rows">
            {m.capabilities.map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="split split-gap">
          <div>
            <h2>You might say</h2>
          </div>
          <div>
            <p className="ask">
              &ldquo;{m.ask}&rdquo;
            </p>
            <p>
              Next: <Link href={`/platform/${next.slug}`} className="textlink">{next.name}</Link>
            </p>
          </div>
        </div>
      </PageBody>
      <Closing location={`platform_${m.slug}`} />
    </>
  );
}
