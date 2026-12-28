import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { audiences } from "@/config/platform";

export const metadata: Metadata = {
  title: "Solutions",
  description: "How individuals, entrepreneurs, established businesses and teams use ModelCorp.",
  alternates: { canonical: "/solutions" },
};

export default function SolutionsPage() {
  return (
    <>
      <PageHead title="One platform. Your kind of work." intro="The same chat for everyone. When you sign up, you say who it's for, and it adjusts to that." />
      <PageBody>
        {audiences.map((a) => (
          <section key={a.slug} id={a.slug} className="audience">
            <div className="split">
              <div>
                <h2>{a.line}</h2>
                <p>
                  <b style={{ color: "var(--fg)" }}>{a.name}.</b> {a.body}
                </p>
              </div>
              <div>
                <h3 style={{ marginBottom: 16 }}>Things to ask</h3>
                <ul>
                  {a.asks.map((f) => (
                    <li key={f}>&ldquo;{f}&rdquo;</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        ))}
      </PageBody>
      <Closing location="solutions" />
    </>
  );
}
