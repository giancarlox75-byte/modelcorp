import type { ReactNode } from "react";
import { Cta } from "./ui";

export function PageHead({ title, intro, children }: { title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div className="wrap">
        <h1>{title}</h1>
        <p>{intro}</p>
        {children}
      </div>
    </header>
  );
}

export function PageBody({ children, prose }: { children: ReactNode; prose?: boolean }) {
  return (
    <div className="page-body white">
      <div className="wrap">{prose ? <div className="prose">{children}</div> : children}</div>
    </div>
  );
}

export function Closing({ title = "See what your business is missing.", location }: { title?: string; location: string }) {
  return (
    <section className="closing">
      <div className="wrap">
        <h2>{title}</h2>
        <Cta href="/signup" name="start_free" location={location}>
          Start free
        </Cta>
      </div>
    </section>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="faq">
      {items.map((f) => (
        <details key={f.q}>
          <summary>{f.q}</summary>
          <p>{f.a}</p>
        </details>
      ))}
    </div>
  );
}
