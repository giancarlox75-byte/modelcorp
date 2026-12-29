import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { Demo } from "@/components/home/Demo";
import { Models } from "@/components/home/Models";
import { Legend, Status } from "@/components/ui";
import { modules } from "@/config/platform";

export const metadata: Metadata = {
  title: "Platform",
  description: "One AI chat with research, specialists, documents, projects and your connected apps behind it. Every part marked by how real it is.",
  alternates: { canonical: "/platform" },
};

export default function PlatformPage() {
  return (
    <>
      <PageHead title="One chat, with everything behind it." intro="Say what you want. ModelCorp plans it, brings in research, specialists and your apps where they help, and hands you finished work. You approve anything it sends or changes." />
      <Demo />
      <Models />
      <PageBody>
        <h2 className="sr">Every part</h2>
        <Legend />
        <ul className="modules split-gap">
          {modules.map((m) => (
            <li key={m.slug}>
              <Link href={`/platform/${m.slug}`}>
                <b>{m.name}</b>
                <span>{m.summary}</span>
                <Status s={m.status} />
              </Link>
            </li>
          ))}
        </ul>
      </PageBody>
      <Closing location="platform" />
    </>
  );
}
