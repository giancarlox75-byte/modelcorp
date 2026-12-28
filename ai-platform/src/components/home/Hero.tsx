"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { findings, RECORDS, sampleBusiness, sampleNote, sources } from "@/config/findings";
import { track } from "@/lib/analytics";
import { useReducedMotion } from "../Score";

const W = 1000;
const ROW = 100;
const GUTTER = 210;
const LAST = 800;
const x = (i: number) => GUTTER + (i / (RECORDS - 1)) * (LAST - GUTTER);
/** Deterministic record heights, so server and browser draw the same picture. */
const tall = (l: number, i: number) => 10 + ((l * 31 + i * 17 + ((i * i) % 23)) % 22);

/** Everyday records on the left, the few that matter picked out, joined to the finding they support. */
export function Hero() {
  const [sel, setSel] = useState(0);
  const [auto, setAuto] = useState(true);
  const reduced = useReducedMotion();
  const f = findings[sel];
  const running = auto && !reduced;

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => !document.hidden && setSel((s) => (s + 1) % findings.length), 4500);
    return () => clearInterval(id);
  }, [running]);

  const choose = (i: number) => {
    setAuto(false);
    setSel(i);
    track("finding_open", { finding: findings[i].id, location: "hero" });
  };

  return (
    <section className="hero">
      <div className="wrap">
        <h1>
          Your business is missing something. <span>ModelCorp finds it.</span>
        </h1>
        <div className="hero-row">
          <p>Connect the tools you already use. ModelCorp shows you what&rsquo;s slipping, does the work you approve, and tells you if it helped.</p>
          <div className="btns">
            <Link href="/signup" className="btn btn-solid" onClick={() => track("hero_cta_click", { cta: "get_started" })}>
              Get started with ModelCorp
            </Link>
            <a href="#demo" className="btn btn-line" onClick={() => track("hero_cta_click", { cta: "see_it_work" })}>
              See it work
            </a>
          </div>
        </div>
      </div>

      <div className="wrap signal">
        <div className="signal-main">
          <svg className="signal-map" viewBox={`0 0 ${W} ${ROW * 5}`} preserveAspectRatio="none" aria-hidden>
            {sources.map((s, l) => (
              <g key={s}>
                <line x1={GUTTER} x2={LAST} y1={l * ROW + 66} y2={l * ROW + 66} className="signal-base" />
                {Array.from({ length: RECORDS }, (_, i) => {
                  const on = f.evidence.some(([a, b]) => a === l && b === i);
                  const h = on ? 46 : tall(l, i);
                  return <line key={i} x1={x(i)} x2={x(i)} y1={l * ROW + 66} y2={l * ROW + 66 - h} className={on ? "tick tick-on" : "tick"} />;
                })}
              </g>
            ))}
            {findings.map((g, k) =>
              k === sel
                ? g.evidence.map(([l, i], n) => {
                    const y = l * ROW + 20;
                    const y2 = k * ROW + ROW / 2;
                    return <path key={`${g.id}-${n}`} className="thread" d={`M${x(i)} ${y} C${x(i) + 120} ${y} ${W - 170} ${y2} ${W} ${y2}`} />;
                  })
                : null,
            )}
          </svg>
          <ul className="signal-sources" aria-label="Connected sources">
            {sources.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
          <ol className="sheet" aria-label={`Findings for ${sampleBusiness}, a sample company`}>
            {findings.map((g, k) => (
              <li key={g.id}>
                <button type="button" aria-pressed={k === sel} onClick={() => choose(k)}>
                  <b>{g.title}</b>
                  <span>{g.short}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        <dl className="why" aria-live={auto ? "off" : "polite"}>
          <div>
            <dt>What happened</dt>
            <dd>{f.happened}</dd>
          </div>
          <div>
            <dt>Why it matters</dt>
            <dd>{f.matters}</dd>
          </div>
          <div>
            <dt>What it can&rsquo;t see</dt>
            <dd>{f.unknown}</dd>
          </div>
          <div>
            <dt>How sure</dt>
            <dd>
              {f.confidence}, from {f.evidence.length} records
            </dd>
          </div>
        </dl>
        <div className="signal-foot">
          <p>{sampleNote} ModelCorp is in development.</p>
          {!reduced && (
            <button type="button" className="textbtn" onClick={() => setAuto(!auto)}>
              {auto ? "Pause" : "Play"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
