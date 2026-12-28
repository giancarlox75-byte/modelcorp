"use client";

import Link from "next/link";
import { useRef, useState } from "react";

type Level = "off" | "read" | "ask";
const levels: [Level, string][] = [
  ["off", "Off"],
  ["read", "Read only"],
  ["ask", "Ask first"],
];
const start: { app: string; what: string; level: Level }[] = [
  { app: "Gmail and Calendar", what: "Messages and appointments", level: "ask" },
  { app: "Notion", what: "Pages and databases", level: "ask" },
  { app: "Stripe", what: "Customers and invoices", level: "read" },
  { app: "PayPal", what: "Transactions and invoices", level: "off" },
];

export function Control() {
  const [apps, setApps] = useState(start);
  const [paused, setPaused] = useState(false);
  const n = useRef(0);
  const [log, setLog] = useState([
    { id: -1, text: "Send an email. Waiting for you." },
    { id: -2, text: "Search Gmail. Done." },
    { id: -3, text: "Add a calendar event. Declined by you." },
  ]);
  const note = (text: string) => setLog((l) => [{ id: ++n.current, text }, ...l].slice(0, 5));

  return (
    <section id="security" className="control">
      <div className="wrap control-grid">
        <div className="control-text">
          <h2>Powerful intelligence. Responsible control.</h2>
          <p>You&rsquo;re letting it into your email and your accounts. These rules are built into the product, not left to the AI to remember.</p>
          <ul>
            <li>You choose what each app allows, and can disconnect it at any time.</li>
            <li>Sending, and changing anything in your apps, waits for your approval.</li>
            <li>What you approve is exactly what runs, and each approval works once.</li>
            <li>Every action and every decision is in your activity log.</li>
            <li>You can stop a reply, or pause everything.</li>
            <li>You can export your data, or delete it all, yourself.</li>
          </ul>
          <Link href="/security" className="textlink">
            Read how it works
          </Link>
        </div>

        <div className="panel">
          <div className="panel-top">
            <h3>Connected apps</h3>
            <button
              type="button"
              className={`btn btn-sm ${paused ? "btn-solid" : "btn-line"}`}
              onClick={() => {
                setPaused(!paused);
                note(paused ? "You resumed ModelCorp." : "You paused everything.");
              }}
            >
              {paused ? "Resume" : "Pause everything"}
            </button>
          </div>
          <ul className="perms" data-paused={paused || undefined}>
            {apps.map((p, i) => (
              <li key={p.app}>
                <div>
                  <b>{p.app}</b>
                  <span>{p.what}</span>
                </div>
                <fieldset>
                  <legend className="sr">{p.app}</legend>
                  {levels.map(([l, label]) => (
                    <label key={l}>
                      <input
                        type="radio"
                        name={`perm-${i}`}
                        checked={p.level === l}
                        onChange={() => {
                          setApps(apps.map((x, k) => (k === i ? { ...x, level: l } : x)));
                          note(`You set ${p.app} to “${label}”.`);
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
          <p className="panel-note">A sketch of the real controls, with sample activity. Try it: nothing is connected.</p>
        </div>
      </div>
    </section>
  );
}
