"use client";

import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Plan, Task } from "@/config/scenarios";

/**
 * The score: ModelCorp conducting, one lane per agent, work handed along the
 * curves. All motion derives from a single CSS variable, --t (0 to 1), so a
 * frame costs one style write and React re-renders only when a status changes.
 */
export const taskState = (task: Task, t: number) => (t >= task.e ? "done" : t >= task.s ? "active" : "queued");

const marks = (plan: Plan, extra: number[]) => [...plan.lanes.flatMap((l) => l.tasks.flatMap((k) => [k.s, k.e])), ...extra].sort((a, b) => a - b);

export function usePlayhead(
  ref: RefObject<HTMLElement | null>,
  { plan, seconds, start, playing, stopAt = 1, extra = [] }: { plan: Plan; seconds: number; start: number; playing: boolean; stopAt?: number; extra?: number[] },
) {
  const t = useRef(start);
  const [step, setStep] = useState(start);

  const seek = (v: number) => {
    t.current = v;
    ref.current?.style.setProperty("--t", String(v));
    setStep(v);
  };

  const cuts = JSON.stringify(marks(plan, extra));
  useEffect(() => {
    const el = ref.current;
    if (!playing || !el) return;
    const points: number[] = JSON.parse(cuts);
    let raf = 0;
    let last = 0;
    let visible = false;
    const frame = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
      last = now;
      const before = t.current;
      if (before >= stopAt) return;
      t.current = Math.min(stopAt, before + dt / seconds);
      if (points.some((p) => p > before && p <= t.current) || t.current >= stopAt) setStep(t.current);
      el.style.setProperty("--t", t.current.toFixed(4));
      raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting === visible) return;
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      last = 0;
      if (visible) raf = requestAnimationFrame(frame);
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref, playing, seconds, stopAt, cuts]);

  return { step, seek };
}

const words = { queued: "Queued", active: "In progress", done: "Completed" };

export function Score({ plan, step, waiting, stopped }: { plan: Plan; step: number; waiting?: boolean; stopped?: boolean }) {
  const n = plan.lanes.length;
  return (
    <div className="score" style={{ "--n": n } as CSSProperties}>
      <svg className="score-links" viewBox={`0 0 100 ${n}`} preserveAspectRatio="none" aria-hidden>
        {plan.links.map(([a, i, b, j], k) => {
          const x1 = plan.lanes[a].tasks[i].e * 100;
          const x2 = plan.lanes[b].tasks[j].s * 100;
          const m = (x1 + x2) / 2;
          const d = `M${x1} ${a + 0.5} C${m} ${a + 0.5} ${m} ${b + 0.5} ${x2} ${b + 0.5}`;
          return (
            <g key={k}>
              <path d={d} className="link-base" />
              <path d={d} className="link-live" style={{ "--s": x1 / 100, "--d": Math.max(0.01, (x2 - x1) / 100) } as CSSProperties} />
            </g>
          );
        })}
      </svg>
      <ul>
        {plan.lanes.map((lane, i) => {
          const states = lane.tasks.map((k) => taskState(k, step));
          const active = states.indexOf("active");
          const all = states.every((s) => s === "done");
          const some = states.includes("done");
          const label =
            i === 0 && stopped
              ? "Stopped by you"
              : i === 0 && waiting
                ? "Waiting for you"
                : active >= 0
                  ? (lane.tasks[active].active ?? words.active)
                  : all
                    ? words.done
                    : i === 0 && some
                      ? "Coordinating"
                      : some
                        ? "Next task queued"
                        : words.queued;
          return (
            <li className="lane" key={lane.agent} data-lead={i === 0 || undefined}>
              <span className="lane-name">{lane.agent}</span>
              <span className="lane-task" aria-hidden>
                {lane.tasks[Math.max(0, states.findIndex((s) => s !== "done"))].label}
              </span>
              <div className="lane-track">
                {lane.tasks.map((k, j) => (
                  <div key={k.label} className="bar" data-state={states[j]} style={{ "--s": k.s, "--d": k.e - k.s, left: `${k.s * 100}%`, width: `${(k.e - k.s) * 100}%` } as CSSProperties}>
                    <i className="bar-fill" />
                    <span className="bar-text">{k.label}</span>
                  </div>
                ))}
              </div>
              <span className="lane-state" data-on={active >= 0 || (i === 0 && waiting) || undefined}>
                {label}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function useReducedMotion() {
  const [reduced, set] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => set(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduced;
}
