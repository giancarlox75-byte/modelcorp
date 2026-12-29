import type { Metadata } from "next";
import Link from "next/link";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { posts } from "@/config/posts";

export const metadata: Metadata = { title: "Blog", description: "Practical guides for running a small business: getting paid, quotes, websites, reviews and AI.", alternates: { canonical: "/blog" } };

export default function BlogPage() {
  return (
    <>
      <PageHead title={"Practical help for small businesses."} intro={"Short guides you can use today, with or without ModelCorp."} />
      <PageBody>
        <ul className="modules">
          {posts.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`}>
                <b>{p.title}</b>
                <span>{p.intro}</span>
              </Link>
            </li>
          ))}
        </ul>
      </PageBody>
      <Closing location="blog" />
    </>
  );
}
