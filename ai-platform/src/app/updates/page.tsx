import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { Status } from "@/components/ui";
import { modules } from "@/config/platform";

export const metadata: Metadata = { title: "Updates", description: "What ModelCorp is building, in what order, and the current status of each part.", alternates: { canonical: "/updates" } };

export default function UpdatesPage() {
  return (
    <>
      <PageHead title={"What we're building, in order."} intro={"No launch dates, because we'd be guessing. This page changes when the work does."} />
      <PageBody>
        {(["available", "first", "later", "vision"] as const).map((s) => {
          const list = modules.filter((m) => m.status === s);
          return list.length ? (
            <div className="split" key={s}>
              <h2 style={{ display: "grid", gap: 14 }}>
                {{ available: "Ready now", first: "Working on now", later: "Next", vision: "Someday" }[s]}
                <Status s={s} />
              </h2>
              <dl className="rows">
                {list.map((m) => (
                  <div key={m.slug}>
                    <dt>
                      <Link href={`/platform/${m.slug}`} className="textlink">
                        {m.name}
                      </Link>
                    </dt>
                    <dd>{m.line}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null;
        })}
      </PageBody>
      <Closing location="updates" />
    </>
  );
}
