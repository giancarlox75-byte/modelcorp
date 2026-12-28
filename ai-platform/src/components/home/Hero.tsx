"use client";

import { track } from "@/lib/analytics";
import { AskBox } from "../AskBox";

export function Hero() {
  return (
    <section className="hero">
      <div className="wrap">
        <h1>
          Say what you want done. <span>ModelCorp does it.</span>
        </h1>
        <div className="hero-row">
          <AskBox location="hero" examples />
          <div className="hero-side">
            <p>One AI chat that researches, plans, writes and does the work, in the apps you already use. Nothing is sent or changed until you approve it.</p>
            <a href="#demo" className="btn btn-line" onClick={() => track("hero_cta_click", { cta: "see_it_work" })}>
              See it work
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
