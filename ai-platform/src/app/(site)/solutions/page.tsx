import type { Metadata } from "next";
import { Closing, PageBody, PageHead } from "@/components/Page";
import { Status } from "@/components/ui";
import { audiences } from "@/config/platform";

export const metadata: Metadata = {
  title: "Solutions",
  description: "What ModelCorp is designed to find for contractors and remodelers, online stores, agencies and new businesses.",
  alternates: { canonical: "/solutions" },
};

export default function SolutionsPage() {
  return (
    <>
      <PageHead title="Every business leaks somewhere different." intro="We're starting with contractors and remodelers, because one good job recovered matters so much to them. The others come after we've earned it." />
      <PageBody>
        {audiences.map((a) => (
          <section key={a.slug} id={a.slug} className="audience">
            <div className="split">
              <div>
                <h2>{a.line}</h2>
                <p>
                  <b style={{ color: "var(--fg)" }}>{a.name}.</b> {a.body}
                </p>
                <p style={{ color: "var(--fg)" }}>
                  <Status s={a.first ? "first" : "later"} />
                </p>
              </div>
              <div>
                <h3 style={{ marginBottom: 16 }}>What it would look for</h3>
                <ul>
                  {a.finds.map((f) => (
                    <li key={f}>{f}</li>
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
