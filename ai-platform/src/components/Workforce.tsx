"use client";

import { useEffect, useRef } from "react";

/** Dozens of lanes of work streaming past: the hero's score, seen from far away. */
export function Workforce() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const c = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0;
    let h = 0;
    let raf = 0;
    let on = false;
    let hatch: CanvasPattern | null = null;
    type Bar = { x: number; w: number; k: number };
    let lanes: { v: number; bars: Bar[]; span: number }[] = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    const size = () => {
      const d = Math.min(2, devicePixelRatio || 1);
      w = cv.clientWidth;
      h = cv.clientHeight;
      cv.width = w * d;
      cv.height = h * d;
      c.setTransform(d, 0, 0, d, 0, 0);
      const t = document.createElement("canvas");
      t.width = t.height = 6;
      const x = t.getContext("2d")!;
      x.strokeStyle = "#fff";
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(-1, 7);
      x.lineTo(7, -1);
      x.stroke();
      hatch = c.createPattern(t, "repeat");
      seed = 7;
      lanes = Array.from({ length: Math.ceil(h / 18) }, () => {
        const bars: Bar[] = [];
        let x = 0;
        while (x < w * 1.4) {
          const bw = 30 + rnd() ** 2 * 260;
          bars.push({ x, w: bw, k: rnd() });
          x += bw + 14 + rnd() * 150;
        }
        return { v: 10 + rnd() * 34, bars, span: x };
      });
    };
    const draw = (s: number) => {
      c.clearRect(0, 0, w, h);
      lanes.forEach((l, i) => {
        const y = i * 18 + 4;
        for (const b of l.bars) {
          const x = ((((b.x - s * l.v) % l.span) + l.span) % l.span) - 300;
          if (x > w || x + b.w < 0) continue;
          if (b.k < 0.42) {
            c.fillStyle = "#fff";
            c.fillRect(x, y, b.w, 10);
          } else if (b.k < 0.72) {
            c.fillStyle = hatch!;
            c.fillRect(x, y, b.w, 10);
          } else {
            c.strokeStyle = "#777";
            c.lineWidth = 1;
            c.strokeRect(x + 0.5, y + 0.5, b.w - 1, 9);
          }
        }
      });
    };
    const frame = (now: number) => {
      draw(now / 1000);
      if (on && !still.matches) raf = requestAnimationFrame(frame);
    };
    size();
    draw(0);
    const ro = new ResizeObserver(() => {
      size();
      draw(performance.now() / 1000);
    });
    ro.observe(cv);
    const io = new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(frame);
    });
    io.observe(cv);
    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);
  return <canvas ref={ref} className="workforce" aria-hidden />;
}
