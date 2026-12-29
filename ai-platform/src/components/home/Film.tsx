"use client";

import { useRef } from "react";
import { track } from "@/lib/analytics";
import { Icon } from "../app/Icon";

/** Filmed in the real app with tests/platform/film.mjs. It loads only when someone asks for it. */
export function Film() {
  const box = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  return (
    <>
      <button
        type="button"
        className="film-open"
        onClick={() => {
          track("cta_click", { cta: "demo", location: "home" });
          box.current?.showModal();
          if (!matchMedia("(prefers-reduced-motion: reduce)").matches) film.current?.play().catch(() => {});
        }}
      >
        <span style={{ color: "var(--brand)" }}>
          <Icon name="play" />
        </span>
        Watch the demo
      </button>
      <dialog ref={box} className="film" aria-labelledby="film-title" onClose={() => film.current?.pause()} onClick={(e) => e.target === e.currentTarget && box.current?.close()}>
        <div>
          <div className="film-head">
            <h2 id="film-title">From one sentence to a yes</h2>
            <button type="button" className="textbtn" onClick={() => box.current?.close()}>
              Close
            </button>
          </div>
          <video ref={film} src="/demo.mp4" poster="/demo.jpg" controls muted playsInline preload="none" width={1600} height={900} aria-describedby="film-says" />
          <p id="film-says">
            No sound. Someone asks for a quote in one sentence. ModelCorp prepares it and waits for approval. The customer accepts it online, and the owner sees it at once. Then it makes a website. Filmed in ModelCorp with a made-up business; the AI&rsquo;s answers were written for the example.
          </p>
        </div>
      </dialog>
    </>
  );
}
