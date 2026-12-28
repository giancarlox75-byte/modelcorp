"use client";

import { useState } from "react";
import { track } from "@/lib/analytics";
import { AskBox } from "../AskBox";
import { Engraving } from "../Engraving";
import { useReducedMotion } from "../Score";

export function Hero() {
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  return (
    <section className="hero white">
      <Engraving paused={paused} />
      <div className="wrap">
        <h1>
          Say what you want done. <span>ModelCorp does it.</span>
        </h1>
        <p className="hero-line">One AI chat that researches, plans, writes and does the work in your apps. Nothing is sent or changed until you approve it.</p>
        <AskBox location="hero" examples typing={!paused && !reduced} />
        <div className="hero-foot">
          <a href="#demo" className="btn btn-line" onClick={() => track("hero_cta_click", { cta: "see_it_work" })}>
            See it work
          </a>
          {!reduced && (
            <button type="button" className="textbtn" onClick={() => setPaused(!paused)}>
              {paused ? "Play motion" : "Pause motion"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
