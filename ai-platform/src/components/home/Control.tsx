"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Level = "off" | "ask" | "on";
const levels: [Level, string][] = [
  ["off", "Never"],
  ["ask", "Ask me"],
  ["on", "Allowed"],
];
const start: { what: string; who: string; level: Level }[] = [
  { what: "Read project files", who: "All agents", level: "on" },
  { what: "Send email", who: "Marketing, Sales", level: "ask" },
  { what: "Edit customer records", who: "Administration", level: "ask" },
  { what: "Make payments", who: "Finance", level: "off" },
];

export function Control() {
  const [perms, setPerms] = useState(start);
  const [paused, setPaused] = useState(false);
  const n = useRef(0);
  const [log, setLog] = useState([
    { id: -1, text: "Marketing asked to send 3 emails. Waiting for you." },
    { id: -2, text: "Research read “Cost sheet” and “Interviews”." },
    { id: -3, text: "Finance was refused access to payments." },
  ]);
  const note = (text: string) => setLog((l) => [{ id: ++n.current, text }, ...l].slice(0, 5));

  return (
    <section id="security" className="control">
      <div className="wrap control-grid">
        <div className="control-text">
          <h2>Powerful intelligence. Responsible control.</h2>
          <p>One day you may trust ModelCorp with your email, your clients and your accounts. These are the rules we are designing it around.</p>
          <ul>
            <li>You grant each permission, and can take it back.</li>
            <li>Sensitive actions wait for your approval.</li>
            <li>You can see what every agent is doing, and what it did.</li>
            <li>Every task keeps a history, and every action is logged.</li>
            <li>You can pause or stop work at any moment.</li>
            <li>Connections to your accounts are designed to be secure, and say in plain words what an agent can reach.</li>
          </ul>
          <Link href="/security" className="textlink">
            Read our security principles
          </Link>
        </div>

        <div className="panel">
          <div className="panel-top">
            <h3>Permissions</h3>
            <button
              type="button"
              className={`btn btn-sm ${paused ? "btn-solid" : "btn-line"}`}
              onClick={() => {
                setPaused(!paused);
                note(paused ? "You resumed all agents." : "You paused all agents.");
              }}
            >
              {paused ? "Resume agents" : "Pause all agents"}
            </button>
          </div>
          <ul className="perms" data-paused={paused || undefined}>
            {perms.map((p, i) => (
              <li key={p.what}>
                <div>
                  <b>{p.what}</b>
                  <span>{p.who}</span>
                </div>
                <fieldset>
                  <legend className="sr">{p.what}</legend>
                  {levels.map(([l, label]) => (
                    <label key={l}>
                      <input
                        type="radio"
                        name={`perm-${i}`}
                        checked={p.level === l}
                        onChange={() => {
                          setPerms(perms.map((x, k) => (k === i ? { ...x, level: l } : x)));
                          note(`You set “${p.what}” to “${label}”.`);
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </fieldset>
              </li>
            ))}
          </ul>
          <h3>Activity</h3>
          <ol className="log" aria-live="polite">
            {log.map((l) => (
              <li key={l.id}>{l.text}</li>
            ))}
          </ol>
          <p className="panel-note">A working sketch of the design, with sample activity. Try it: nothing is connected.</p>
        </div>
      </div>
    </section>
  );
}
