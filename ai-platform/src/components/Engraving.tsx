"use client";

import { useEffect, useRef } from "react";

const vert = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

/** Fine engraved lines on black, as on a banknote plate. They bend around the ask box, the pointer and each keystroke. */
const frag = `#version 300 es
precision highp float;
uniform vec2 res; uniform float dpr, t, heat, tap, foot; uniform vec4 box; uniform vec2 ptr;
out vec4 c;
void main(){
  vec2 p = vec2(gl_FragCoord.x / dpr, res.y - gl_FragCoord.y / dpr);
  float wide = smoothstep(620., 1000., res.x);
  vec2 q = p / mix(260., 430., wide);
  float h = .60 * sin(q.x * 1.15 + t * .16 + 1.3 * sin(q.y * .9 - t * .11))
          + .32 * sin(q.x * 2.3 - q.y * 1.5 - t * .13 + 1.5 * sin(q.x * .7 + t * .09))
          + .30 * sin(q.x * .6 + q.y * 2.2 + t * .10);
  vec2 a = abs(p - box.xy) - box.zw;
  float d = max(length(max(a, 0.)) + min(max(a.x, a.y), 0.), 0.);
  float ring = exp(-pow((d - tap * 460.) / 46., 2.)) * exp(-tap * 1.5);
  vec2 m = p - ptr;
  float lift = heat * exp(-dot(m, m) / 26000.);
  float bend = h * mix(3.4, 5.6, wide) - 2.6 * exp(-d / 150.) + 1.5 * lift + .9 * ring;
  float phase = p.y / mix(7.5, 9., wide) + bend;
  float u = abs(p.x - box.x) / (res.x * .5);
  float under = box.y + box.w - 6.;
  float top = mix(under, res.y * .10, wide * smoothstep(.5, 1.12, u));
  float y = clamp((p.y - top) / (res.y - foot - top), 0., 1.);
  float tone = pow(y, 1.25) * 1.12 + (.30 * h + .22 * lift + .25 * ring) * smoothstep(0., .25, y) * (1. - smoothstep(.72, 1., y));
  // Quiet by design: the lines never join, and fade towards the bottom edge.
  tone = clamp(tone, 0., .46);
  float w = fwidth(phase) * .75;
  float f = abs(fract(phase) - .5);
  float ink = (1. - smoothstep(tone * .5 - w, tone * .5 + w, f)) * smoothstep(0., .07, tone);
  ink *= 1. - smoothstep(.7, 1., p.y / res.y);
  c = vec4(vec3(mix(10. / 255., .42, ink)), 1.);
}`;

export function Engraving({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const stop = useRef(paused);
  const kick = useRef(() => {});
  useEffect(() => {
    stop.current = paused;
    kick.current();
  }, [paused]);

  useEffect(() => {
    const cv = ref.current!;
    const host = cv.parentElement!;
    const around = host.querySelector<HTMLElement>(".ask")!;
    const gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return;
    const prog = gl.createProgram()!;
    for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    // The plain CSS lines underneath stay visible.
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, "a");
    gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
    const at = (n: string) => gl.getUniformLocation(prog, n);
    const u = { res: at("res"), dpr: at("dpr"), t: at("t"), heat: at("heat"), tap: at("tap"), foot: at("foot"), box: at("box"), ptr: at("ptr") };

    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    let before = 0;
    let time = 4;
    let tap = 9;
    let heat = 0;
    let want = 0;
    let seen = true;
    const ptr = [0, 0];
    const aim = [0, 0];

    const size = () => {
      const r = cv.getBoundingClientRect();
      const b = around.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * dpr);
      cv.height = Math.round(r.height * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(u.res, r.width, r.height);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform1f(u.foot, r.width < 700 ? 130 : 110);
      gl.uniform4f(u.box, b.left - r.left + b.width / 2, b.top - r.top + b.height / 2, b.width / 2, b.height / 2);
    };
    const draw = () => {
      gl.uniform1f(u.t, time);
      gl.uniform1f(u.tap, tap);
      gl.uniform1f(u.heat, heat);
      gl.uniform2f(u.ptr, ptr[0], ptr[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      cv.dataset.on = "true";
    };
    const moving = () => seen && !document.hidden && !stop.current && !still.matches;
    const frame = (now: number) => {
      raf = moving() ? requestAnimationFrame(frame) : 0;
      if (now - before < 30) return;
      const dt = Math.min((now - before) / 1000, 0.1);
      before = now;
      time += dt;
      tap += dt;
      heat += (want - heat) * Math.min(1, dt * 4);
      ptr[0] += (aim[0] - ptr[0]) * Math.min(1, dt * 7);
      ptr[1] += (aim[1] - ptr[1]) * Math.min(1, dt * 7);
      draw();
    };
    const go = () => {
      if (!raf && moving()) raf = requestAnimationFrame(frame);
    };
    kick.current = go;

    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = host.getBoundingClientRect();
      aim[0] = e.clientX - r.left;
      aim[1] = e.clientY - r.top;
      if (heat < 0.02) [ptr[0], ptr[1]] = aim;
      want = 1;
    };
    const leave = () => (want = 0);
    const type = () => {
      if (tap > 0.35) tap = 0;
    };
    const ro = new ResizeObserver(() => {
      size();
      draw();
    });
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      go();
    });
    ro.observe(host);
    ro.observe(around);
    io.observe(host);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    host.addEventListener("input", type);
    document.addEventListener("visibilitychange", go);
    still.addEventListener("change", go);
    size();
    draw();
    go();
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      host.removeEventListener("input", type);
      document.removeEventListener("visibilitychange", go);
      still.removeEventListener("change", go);
      kick.current = () => {};
    };
  }, []);

  return <canvas ref={ref} className="engraving" aria-hidden />;
}
