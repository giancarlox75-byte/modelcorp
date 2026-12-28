"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { findings, sampleNote } from "@/config/findings";
import { APPROVAL_AT, scenarios, type Output } from "@/config/scenarios";
import { track } from "@/lib/analytics";
import { Score, usePlayhead, useReducedMotion } from "../Score";
import { Cta } from "../ui";

type Phase = "idle" | "running" | "paused" | "ending";

export function Demo() {
  const [id, setId] = useState(scenarios[0].id);
  const sc = scenarios.find((s) => s.id === id)!;
  const finding = findings.find((f) => f.id === id)!;
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<Phase>("idle");
  const [approved, setApproved] = useState<boolean | null>(null);
  const [pick, setPick] = useState<number | null>(null);

  // Declining ends the work where it stands: nothing after the approval runs.
  const { step, seek } = usePlayhead(box, {
    plan: sc.plan,
    seconds: 18,
    start: 0,
    playing: phase === "running" || (phase === "ending" && approved === true),
    stopAt: approved ? 1 : APPROVAL_AT,
    extra: sc.outputs.map((o) => o.at),
  });

  const waiting = phase === "running" && approved === null && step >= APPROVAL_AT;
  const done = approved === true && step >= 1;
  const stopped = approved === false;

  useEffect(() => {
    if (done || stopped) track("demo_complete", { finding: id });
  }, [done, stopped, id]);

  const ready = sc.outputs.filter((o) => step >= o.at);
  const shown = pick !== null && pick < ready.length ? pick : ready.length - 1;

  const reset = (next: string, run: boolean) => {
    setId(next);
    setApproved(null);
    setPick(null);
    seek(run && reduced ? APPROVAL_AT : 0);
    setPhase(run ? "running" : "idle");
    if (run) track("demo_start", { finding: next });
  };

  const decide = (yes: boolean) => {
    track("demo_approval", { finding: id, approved: yes });
    setApproved(yes);
    setPhase("ending");
    if (yes && reduced) seek(1);
    panel.current?.focus({ preventScroll: true });
  };

  return (
    <section id="demo" className="demo">
      <div className="wrap">
        <div className="demo-head">
          <h2>Pick a finding. Watch it become a result.</h2>
          <p>
            This is a scripted simulation of how ModelCorp is designed to work. No agents are running, and nothing is sent anywhere. {sampleNote}
          </p>
        </div>

        <div className="goals" role="group" aria-label="Choose a finding">
          {findings.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === id}
              onClick={() => {
                track("finding_open", { finding: f.id, location: "demo" });
                reset(f.id, true);
              }}
            >
              {f.title}
            </button>
          ))}
        </div>

        <div className="stage" ref={box} style={{ "--t": 0 } as CSSProperties}>
          <div className="stage-top">
            <div className="stage-find">
              <h3>{finding.title}</h3>
              <p>
                {finding.happened} {finding.matters}
              </p>
            </div>
            <div className="btns">
              {phase === "idle" && (
                <button type="button" className="btn btn-solid" onClick={() => reset(id, true)}>
                  {finding.action}
                </button>
              )}
              {(phase === "running" || phase === "paused") && !waiting && (
                <button type="button" className="btn btn-line" onClick={() => setPhase(phase === "running" ? "paused" : "running")}>
                  {phase === "running" ? "Pause" : "Resume"}
                </button>
              )}
              {(done || stopped) && (
                <button type="button" className="btn btn-line" onClick={() => reset(id, true)}>
                  Run again
                </button>
              )}
            </div>
          </div>

          <Score plan={sc.plan} step={phase === "idle" ? -1 : step} waiting={waiting} stopped={stopped} />

          <div className="stage-low">
            <div className="decision" ref={panel} tabIndex={-1} aria-live="polite">
              {done ? (
                <>
                  <p className="when">30 days later</p>
                  <h3>{sc.result.verdict}.</h3>
                  <dl>
                    <div>
                      <dt>Expected</dt>
                      <dd>{sc.result.expected}</dd>
                    </div>
                    <div>
                      <dt>Happened</dt>
                      <dd>{sc.result.happened}</dd>
                    </div>
                    <div>
                      <dt>Next</dt>
                      <dd>{sc.result.next}</dd>
                    </div>
                  </dl>
                  <Cta href="/signup" name="get_started" location="demo_complete">
                    Get started
                  </Cta>
                </>
              ) : stopped ? (
                <>
                  <h3>Stopped.</h3>
                  <p>{sc.declined}</p>
                </>
              ) : waiting ? (
                <>
                  <h3>{sc.approval.title}</h3>
                  <p>{sc.approval.detail}</p>
                  <div className="btns">
                    <button type="button" className="btn btn-solid" onClick={() => decide(true)}>
                      {sc.approval.yes}
                    </button>
                    <button type="button" className="btn btn-line" onClick={() => decide(false)}>
                      {sc.approval.no}
                    </button>
                  </div>
                </>
              ) : phase === "idle" ? (
                <>
                  <h3>You decide what happens</h3>
                  <p>Agents prepare the work. Before anything reaches a customer or touches money, it stops and asks you.</p>
                </>
              ) : phase === "ending" ? (
                <>
                  <h3>Approved.</h3>
                  <p>The work goes out, and ModelCorp starts watching for the result.</p>
                </>
              ) : (
                <>
                  <h3>{phase === "paused" ? "Everything is on hold" : step < 0.09 ? "Making a plan" : "Preparing the work"}</h3>
                  <p>{phase === "paused" ? "Nothing moves until you resume." : "Each piece appears here as soon as it's ready to read."}</p>
                </>
              )}
            </div>

            <div className="papers">
              <div className="paper-tabs" role="group" aria-label="Prepared work">
                {sc.outputs.map((o, k) => (
                  <button key={o.title} type="button" disabled={k >= ready.length} aria-pressed={k === shown} onClick={() => setPick(k)}>
                    {o.title}
                  </button>
                ))}
              </div>
              {shown >= 0 ? <Paper key={id + shown} o={ready[shown]} /> : <div className="paper paper-empty">Prepared work will be placed here.</div>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Paper({ o }: { o: Output }) {
  return (
    <article className="paper">
      <header>
        <h4>{o.title}</h4>
        <span>From {o.from}</span>
      </header>
      {o.kind === "table" ? (
        <>
          <table>
            <thead>
              <tr>
                {o.cols.map((c) => (
                  <th key={c} scope="col">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {o.rows.map((r) => (
                <tr key={r[0]}>
                  {r.map((c, i) => (
                    <td key={i}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {o.note && <p className="paper-note">{o.note}</p>}
        </>
      ) : (
        <dl>
          {o.parts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
