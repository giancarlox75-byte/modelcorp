"use client";

import { useEffect, useRef, useState } from "react";
import { Md } from "./Md";

/** Slides are Markdown with a line of --- between them. What follows a line that says "Notes:" is only for the speaker. */
const split = (text: string) =>
  text
    .replace(/\r/g, "")
    .split(/\n\s*---+\s*\n/)
    .map((s) => {
      const [show, ...notes] = s.split(/^\s*\**Notes:\**\s*/im);
      return { show: show.trim(), notes: notes.join("\n").trim() };
    })
    .filter((s) => s.show);

const Slide = ({ text, n, of }: { text: string; n: number; of: number }) => (
  <div className="slide white" data-kind={/^#+ .+(\n+[^\n#|*-][^\n]{0,160})?$/.test(text) ? "title" : undefined} data-full={text.length > 480 || undefined}>
    <Md>{text}</Md>
    <span className="slide-no" aria-hidden>
      {n} / {of}
    </span>
  </div>
);

export function Slides({ children }: { children: string }) {
  const slides = split(children);
  const [at, setAt] = useState<number | null>(null);
  const stage = useRef<HTMLDialogElement>(null);
  const last = slides.length - 1;
  const move = (by: number) => setAt((x) => (x === null ? x : Math.min(last, Math.max(0, x + by))));
  useEffect(() => {
    const d = stage.current!;
    if (at !== null && !d.open) {
      d.showModal();
      d.requestFullscreen?.().catch(() => {});
    }
    if (at === null && d.open) d.close();
  }, [at]);
  return (
    <>
      <div className="btns no-print">
        <button type="button" className="btn btn-solid btn-sm" onClick={() => setAt(0)}>
          Present
        </button>
      </div>
      <ol className="slides">
        {slides.map((s, i) => (
          <li key={i}>
            <Slide text={s.show} n={i + 1} of={slides.length} />
            {s.notes && (
              <div className="slide-notes no-print">
                <b>Notes</b>
                <Md>{s.notes}</Md>
              </div>
            )}
          </li>
        ))}
      </ol>
      <dialog
        ref={stage}
        className="present"
        aria-label="Presentation"
        onClose={() => {
          setAt(null);
          if (document.fullscreenElement) void document.exitFullscreen();
        }}
        onKeyDown={(e) => {
          if (["ArrowRight", "PageDown", " "].includes(e.key)) move(1);
          else if (["ArrowLeft", "PageUp"].includes(e.key)) move(-1);
          else return;
          e.preventDefault();
        }}
      >
        {at !== null && slides[at] && (
          <>
            <Slide text={slides[at].show} n={at + 1} of={slides.length} />
            <div className="present-bar">
              <button type="button" className="textbtn" onClick={() => move(-1)} disabled={at === 0}>
                Back
              </button>
              <button type="button" className="textbtn" onClick={() => move(1)} disabled={at === last}>
                Next
              </button>
              <button type="button" className="textbtn" onClick={() => setAt(null)}>
                End
              </button>
            </div>
          </>
        )}
      </dialog>
    </>
  );
}
