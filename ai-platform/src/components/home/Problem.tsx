"use client";

import { useEffect, useRef, type CSSProperties } from "react";

/** x and y are the scattered offsets, in % of a tile; r is rotation. */
const tiles: { name: string; before: string; after: string; x: number; y: number; r: number }[] = [
  { name: "Inbox", before: "The client approved the quote.", after: "The client approved the quote.", x: -34, y: 6, r: -7 },
  { name: "CRM", before: "Still says “pending”.", after: "Deal marked as won.", x: 18, y: 2, r: 4 },
  { name: "Calendar", before: "No kickoff booked.", after: "Kickoff proposed for Tuesday.", x: 34, y: 14, r: 9 },
  { name: "Invoices", before: "Nothing sent.", after: "Drafted, waiting for your yes.", x: -20, y: 22, r: 5 },
  { name: "Projects", before: "No project yet.", after: "Set up, with first tasks.", x: 8, y: 18, r: -5 },
  { name: "Files", before: "quote_final_v3 (2).pdf", after: "Approved version linked.", x: 30, y: -10, r: -10 },
  { name: "Contracts", before: "Unsigned, and unnoticed.", after: "Ready to sign.", x: -36, y: 10, r: -4 },
  { name: "Forecast", before: "Last updated in March.", after: "Updated with the new deal.", x: -4, y: 24, r: 8 },
  { name: "AI chat", before: "Has no idea any of this happened.", after: "Knows the whole story.", x: 26, y: 18, r: 4 },
];

const ease = (v: number) => (v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

export function Problem() {
  const track = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = track.current!;
    const cells = [...stage.current!.children] as HTMLElement[];
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const draw = () => {
      raf = 0;
      const box = el.getBoundingClientRect();
      const p = still.matches ? 0.7 : clamp(-box.top / (box.height - innerHeight));
      cells.forEach((c, i) => {
        const a = ease(clamp((p - 0.1 - i * 0.018) / 0.34));
        c.style.setProperty("--a", a.toFixed(4));
        c.dataset.joined = String(a > 0.96);
      });
      const e = ease(clamp((p - 0.78) / 0.22));
      const s = stage.current!;
      const pr = pin.current!.getBoundingClientRect();
      const sr = s.getBoundingClientRect();
      const k = 1 - e;
      sheet.current!.style.clipPath = `inset(${(sr.top - pr.top) * k}px ${(pr.right - sr.right) * k}px ${(pr.bottom - sr.bottom) * k}px ${(sr.left - pr.left) * k}px)`;
      sheet.current!.style.visibility = p > 0.76 ? "visible" : "hidden";
      pin.current!.dataset.joined = String(p > 0.5);
    };
    const ask = () => {
      raf ||= requestAnimationFrame(draw);
    };
    draw();
    addEventListener("scroll", ask, { passive: true });
    addEventListener("resize", ask);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("scroll", ask);
      removeEventListener("resize", ask);
    };
  }, []);

  return (
    <section className="problem" aria-labelledby="problem-title">
      <div className="wrap problem-intro">
        <h2 id="problem-title">Your work is scattered. Your intelligence shouldn&rsquo;t be.</h2>
        <p>
          One client says yes, and you spend the afternoon telling every other tool about it. You copy, you paste, you switch tabs, you chase. Even your AI tools wait in separate windows for you to
          explain it all again. The things nobody noticed stay unnoticed.
        </p>
      </div>
      <div className="problem-track" ref={track}>
        <div className="problem-pin" ref={pin}>
          <div className="problem-sheet" ref={sheet} aria-hidden />
          <div className="problem-caption">
            <p>Nine tools. Nobody told the other eight.</p>
            <p>One picture. Now it can tell you what&rsquo;s missing.</p>
          </div>
          <div className="problem-stage" ref={stage} aria-hidden>
            {tiles.map((t) => (
              <div className="tile" key={t.name} style={{ "--x": `${t.x}%`, "--y": `${t.y}%`, "--r": `${t.r}deg` } as CSSProperties}>
                <b>{t.name}</b>
                <span className="tile-before">{t.before}</span>
                <span className="tile-after">{t.after}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
