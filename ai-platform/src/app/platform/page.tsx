import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { Legend } from "@/components/home/Platform";
import { Status } from "@/components/ui";
import { modules } from "@/config/platform";

export const metadata: Metadata = {
  title: "Platform",
  description: "How ModelCorp finds problems and opportunities across your tools, does the work you approve and checks the result. Every part marked by how real it is.",
  alternates: { canonical: "/platform" },
};

export default function PlatformPage() {
  return (
    <>
      <PageHead title="Find it. Fix it. See if it worked." intro="ModelCorp is one system with a simple loop. It reads across the tools you connect, brings you what matters, does the work you approve, and returns with the result." />
      <PageBody>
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
