"use client";

import { useSyncExternalStore } from "react";
import { aiModels, AUTO, nextModels, onPick, openModels, pickedModel, pickModel } from "@/config/models";
import { track } from "@/lib/analytics";
import { Status } from "../ui";

export function Models() {
  const picked = useSyncExternalStore(onPick, pickedModel, () => AUTO);
  const use = (id: string) => {
    pickModel(id);
    track("model_pick", { model: id });
  };
  return (
    <section className="models" id="models">
      <div className="wrap">
        <div className="models-head">
          <h2>Leading AI models. One subscription.</h2>
          <p>Every plan includes the AI, so there&rsquo;s no other account to open. Pick a favorite, or let ModelCorp choose. We&rsquo;ll use it when you start.</p>
        </div>
        <ul className="models-list">
          {aiModels.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => use(m.id)} aria-pressed={picked === m.id}>
                <span className="models-name">
                  <b>{m.name}</b>
                  <span>{m.line}</span>
                </span>
                <span className="models-good">{m.good}</span>
                <span className="models-cost">
                  {m.credits}
                  {m.plans && <span>Pro and Business</span>}
                </span>
                <span className="models-go">{picked === m.id ? "Chosen" : "Choose"}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="models-foot">
          <button type="button" className="btn btn-solid" onClick={() => use(AUTO)}>
            Choose for me
          </button>
          <p>ModelCorp uses Opus for the main work, Sonnet for its specialists and Haiku for small jobs.</p>
          {([["available", openModels], ["later", nextModels]] as const).map(([s, list]) =>
            list.length ? (
              <div className="models-next" key={s}>
                <Status s={s} />
                <p>{list.map((m) => `${m.name} from ${m.maker}`).join(" and ")}, in the same chat.</p>
              </div>
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
