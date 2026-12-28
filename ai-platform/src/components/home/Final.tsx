import { AskBox } from "../AskBox";
import { Workforce } from "../Workforce";

export function Final() {
  return (
    <section className="final">
      <Workforce />
      <div className="wrap">
        <h2>What should it do first?</h2>
        <div className="final-row">
          <p>Ask for something you&rsquo;ve been putting off. It will be waiting in your first chat.</p>
          <div>
            <AskBox location="final" />
            <p className="final-note">Get started free. Upgrade when you&rsquo;re ready.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
