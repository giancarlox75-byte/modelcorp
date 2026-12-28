import type { Metadata } from "next";
import Link from "next/link";
import { PageBody, PageHead } from "@/components/Page";

export const metadata: Metadata = { title: "Blog", description: "Writing from ModelCorp.", alternates: { canonical: "/blog" } };

export default function BlogPage() {
  return (
    <>
      <PageHead title={"Nothing here yet."} intro={"We'll write when we've learned something worth your time, starting with what we find in real businesses."} />
      <PageBody prose>
        <h2>In the meantime</h2>
        <ul>
          <li><Link href="/docs">How ModelCorp works</Link></li>
          <li><Link href="/updates">What we&rsquo;re building, in order</Link></li>
          <li><Link href="/security">How we think about security</Link></li>
        </ul>
      </PageBody>
    </>
  );
}
