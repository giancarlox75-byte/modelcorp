import { Cta } from "../ui";
import { Workforce } from "../Workforce";

export function Final() {
  return (
    <section className="final">
      <Workforce />
      <div className="wrap">
        <h2>Find out what you&rsquo;ve been missing.</h2>
        <div className="final-row">
          <p>The next good decision for your business is probably sitting in something you already have. Let ModelCorp help you find it, act on it, and learn from it.</p>
          <div>
            <Cta href="/signup" name="start_building" location="final">
              Start building with ModelCorp
            </Cta>
            <p className="final-note">Get started free. Upgrade when you&rsquo;re ready.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
