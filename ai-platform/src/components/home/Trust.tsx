import Link from "next/link";
import { testimonials } from "@/config/site";

export function Trust() {
  return (
    <section className="trust white">
      <div className="wrap">
        {testimonials.length > 0 ? (
          <div className="quotes">
            {testimonials.map((t) => (
              <figure key={t.name}>
                <blockquote>{t.quote}</blockquote>
                <figcaption>
                  {t.name}, {t.role}
                </figcaption>
              </figure>
            ))}
          </div>
        ) : (
          <>
            <h2>This space is reserved for real customers.</h2>
            <p>
              We&rsquo;re early, so there are no testimonials, case studies or big round numbers here yet. When people get results with ModelCorp, they&rsquo;ll tell you themselves. Until then, judge
              us on <a href="#demo">the demo</a>, <Link href="/security">how we think about security</Link> and <Link href="/updates">what we&rsquo;re building</Link>.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
