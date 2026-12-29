import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Md } from "@/components/app/Md";
import { PageBody, PageHead } from "@/components/Page";
import { Cta } from "@/components/ui";
import { getPost, posts } from "@/config/posts";
import { site } from "@/config/site";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => posts.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = getPost((await params).slug);
  return p ? { title: p.title, description: p.intro, alternates: { canonical: `/blog/${p.slug}` }, openGraph: { type: "article", publishedTime: p.date } } : {};
}

export default async function PostPage({ params }: Props) {
  const p = getPost((await params).slug);
  if (!p) notFound();
  const by = { "@type": "Organization", name: site.name, url: site.url };
  const schema = { "@context": "https://schema.org", "@type": "Article", headline: p.title, description: p.intro, datePublished: p.date, author: by, publisher: by, mainEntityOfPage: `${site.url}/blog/${p.slug}` };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <PageHead title={p.title} intro={p.intro} />
      <PageBody prose>
        <div className="post">
          <Md>{p.body}</Md>
        </div>
        <h2>Or let ModelCorp do it</h2>
        <p>Say: &ldquo;{p.ask.replace(/: $/, "…")}&rdquo; It prepares the work, and nothing is sent until you approve it.</p>
        <Cta href="/signup" name="start_free" location="blog_post">
          Start free
        </Cta>
        <p>
          <Link href="/blog">All guides</Link>
        </p>
      </PageBody>
    </>
  );
}
