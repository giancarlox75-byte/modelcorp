import Link from "next/link";
import { getModule, modules, statusNote, type Module, type Status as S } from "@/config/platform";
import { AgentsTable } from "../Agents";
import { previews } from "../Previews";
import { Status } from "../ui";

const order: S[] = ["available", "first", "later", "vision"];

export function Legend() {
  return (
    <ul className="legend">
      {order
        .filter((s) => modules.some((m) => m.status === s))
        .map((s) => (
          <li key={s}>
            <Status s={s} />
            <span>{statusNote[s]}</span>
          </li>
        ))}
    </ul>
  );
}

export function Platform() {
  const shown = ["intelligence", "business-intelligence", "execution", "office", "agents", "connect"];
  const rest = modules.filter((m) => !shown.includes(m.slug));
  return (
    <section id="platform" className="platform white">
      <div className="wrap platform-head">
        <h2>One chat, with everything behind it.</h2>
        <div>
          <p>You never have to choose a tool or an AI model. Ask, and ModelCorp brings in what the job needs. Every part says how real it is.</p>
          <Legend />
        </div>
      </div>
      {["intelligence", "business-intelligence", "execution", "office"].map((slug) => (
        <Feature key={slug} m={getModule(slug)!} />
      ))}
      <div className="wrap feature-wide">
        <Text m={getModule("agents")!} />
        <AgentsTable />
      </div>
      <Feature m={getModule("connect")!} />
      <div className="wrap rest">
        <h3>Also part of the platform</h3>
        <ul>
          {rest.map((m) => (
            <li key={m.slug}>
              <Link href={`/platform/${m.slug}`}>
                <b>{m.name}</b>
                <span>{m.summary}</span>
                <Status s={m.status} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Feature({ m }: { m: Module }) {
  const Preview = previews[m.slug];
  return (
    <div className="wrap feature">
      <Text m={m} />
      <Preview />
    </div>
  );
}

function Text({ m }: { m: Module }) {
  return (
    <div className="module-text">
      <h3>{m.line}</h3>
      <p>{m.summary}</p>
      <p className="module-meta">
        <Link href={`/platform/${m.slug}`} className="textlink">
          {m.name}
        </Link>
        <Status s={m.status} />
      </p>
    </div>
  );
}
