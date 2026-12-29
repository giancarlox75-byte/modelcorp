"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { filmNote, films } from "@/config/films";
import { track } from "@/lib/analytics";
import { Icon } from "../app/Icon";

/** The films, opened from the home page. Nothing loads until someone asks for it. */
export function Film() {
  const [at, setAt] = useState<number | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const film = films[at ?? 0];
  useEffect(() => {
    if (at === null) return;
    if (!box.current?.open) box.current?.showModal();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {});
  }, [at]);
  return (
    <>
      <button
        type="button"
        className="film-open"
        onClick={() => {
          track("cta_click", { cta: "demo", location: "home" });
          setAt(0);
        }}
      >
        <span style={{ color: "var(--brand)" }}>
          <Icon name="play" />
        </span>
        Watch it work
      </button>
      <dialog
        ref={box}
        className="film"
        aria-labelledby="film-title"
        onClose={() => {
          video.current?.pause();
          setAt(null);
        }}
        onClick={(e) => e.target === e.currentTarget && box.current?.close()}
      >
        <div>
          <div className="film-head">
            <h2 id="film-title">{film.name}</h2>
            <button type="button" className="textbtn" onClick={() => box.current?.close()}>
              Close
            </button>
          </div>
          <video key={film.id} ref={video} src={`/films/${film.id}.mp4`} poster={at === null ? undefined : `/films/${film.id}.jpg`} controls muted playsInline preload="none" width={1600} height={900} aria-describedby="film-says" />
          <div className="film-list" role="group" aria-label="Choose a film">
            {films.map((f, i) => (
              <button key={f.id} type="button" aria-pressed={f === film} onClick={() => setAt(i)}>
                {f.name}
              </button>
            ))}
          </div>
          <p id="film-says">
            {film.says} {filmNote} <Link href="/videos" className="textlink">All videos</Link>
          </p>
        </div>
      </dialog>
    </>
  );
}
