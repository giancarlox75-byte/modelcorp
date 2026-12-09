"use client";

import { useState } from "react";

/**
 * An illustration of a wall-mounted home control screen. It is a website
 * demonstration only: it does not connect to or control any device.
 */

type State = { lights: number; shades: number; temp: number; locked: boolean; armed: boolean; media: boolean };

const SCENES: { k: string; l: string; d: string; s: State }[] = [
  { k: "morning", l: "Good Morning", d: "Lights up, blinds raised, comfort temperature", s: { lights: 80, shades: 100, temp: 70, locked: true, armed: false, media: false } },
  { k: "away", l: "Away", d: "Doors locked, lights off, eco temperature, security on", s: { lights: 0, shades: 40, temp: 64, locked: true, armed: true, media: false } },
  { k: "movie", l: "Movie Night", d: "Lights dimmed, shades closed, entertainment on", s: { lights: 15, shades: 0, temp: 69, locked: true, armed: false, media: true } },
  { k: "night", l: "Good Night", d: "Lights off, doors locked, cooler temperature, security on", s: { lights: 0, shades: 0, temp: 66, locked: true, armed: true, media: false } },
];

function Tile({ label, value, on, onClick }: { label: string; value: string; on: boolean; onClick?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col justify-between rounded-2xl p-3.5 text-left transition-colors duration-500 ${on ? "bg-white text-black" : "bg-white/[0.07] text-white hover:bg-white/[0.11]"}`}
    >
      <span className={`text-[11px] uppercase tracking-[0.12em] ${on ? "text-black/55" : "text-white/55"}`}>{label}</span>
      <span className="mt-5 text-[17px] tracking-[-0.01em]">{value}</span>
    </button>
  );
}

export function ControlPanelDemo({ image = "/renders/living-room.webp", compact = false }: { image?: string; compact?: boolean }) {
  const [scene, setScene] = useState("morning");
  const [st, setSt] = useState<State>(SCENES[0].s);
  const apply = (k: string) => {
    const s = SCENES.find((x) => x.k === k)!;
    setScene(k);
    setSt(s.s);
  };
  const tweak = (patch: Partial<State>) => {
    setScene("");
    setSt((s) => ({ ...s, ...patch }));
  };
  // The room behind reacts to the lights and shades.
  const brightness = 0.35 + (st.lights / 100) * 0.45 + (st.shades / 100) * 0.35;

  return (
    <figure>
      <div className="relative overflow-hidden bg-ink-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover transition-[filter] duration-700" style={{ filter: `brightness(${brightness})` }} />
        <div className={`relative grid place-items-center px-4 ${compact ? "py-10 md:py-14" : "py-12 md:py-20"}`}>
          {/* The wall screen */}
          <div className="w-full max-w-[520px] rounded-[30px] bg-[#0b0b0b] p-2.5 shadow-[0_50px_120px_-30px_rgba(0,0,0,0.9)] ring-1 ring-white/10">
            <div className="rounded-[22px] bg-gradient-to-b from-[#1a1a1a] to-[#101010] p-4 md:p-5">
              <div className="flex items-center justify-between text-[12px] text-white/70">
                <span>Home</span>
                <span className="tabular-nums">Inside {st.temp}°</span>
              </div>
              <p className="mt-3 text-[20px] tracking-[-0.02em] text-white md:text-[22px]">{SCENES.find((s) => s.k === scene)?.l ?? "Custom"}</p>
              <p className="mt-1 min-h-[2.5em] text-[12.5px] leading-snug text-white/60">{SCENES.find((s) => s.k === scene)?.d ?? "Adjusted by hand."}</p>

              <div className="mt-4 grid grid-cols-4 gap-1.5">
                {SCENES.map((s) => (
                  <button
                    key={s.k}
                    type="button"
                    onClick={() => apply(s.k)}
                    aria-pressed={scene === s.k}
                    className={`rounded-xl px-1 py-2.5 text-[11.5px] leading-tight transition-colors ${scene === s.k ? "bg-white text-black" : "bg-white/[0.07] text-white/85 hover:bg-white/[0.12]"}`}
                  >
                    {s.l}
                  </button>
                ))}
              </div>

              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <Tile label="Lights" value={st.lights ? `${st.lights}%` : "Off"} on={st.lights > 0} onClick={() => tweak({ lights: st.lights ? 0 : 80 })} />
                <Tile label="Shades" value={st.shades === 100 ? "Open" : st.shades === 0 ? "Closed" : `${st.shades}%`} on={st.shades > 0} onClick={() => tweak({ shades: st.shades ? 0 : 100 })} />
                <Tile label="Climate" value={`${st.temp}°`} on={false} onClick={() => tweak({ temp: st.temp >= 74 ? 64 : st.temp + 2 })} />
                <Tile label="Front door" value={st.locked ? "Locked" : "Unlocked"} on={st.locked} onClick={() => tweak({ locked: !st.locked })} />
                <Tile label="Security" value={st.armed ? "Armed" : "Off"} on={st.armed} onClick={() => tweak({ armed: !st.armed })} />
                <Tile label="Media" value={st.media ? "On" : "Off"} on={st.media} onClick={() => tweak({ media: !st.media })} />
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/60">
        Demonstration interface · Screens, features and compatible devices depend on the system chosen for your home
      </figcaption>
    </figure>
  );
}
