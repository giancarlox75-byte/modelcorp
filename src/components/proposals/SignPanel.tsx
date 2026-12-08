"use client";

import { useActionState, useRef, useState, type PointerEvent } from "react";
import type { PublicProposalState } from "@/app/p/[token]/actions";

type Action = (state: PublicProposalState, form: FormData) => Promise<PublicProposalState>;

const W = 600;
const H = 160;

/** Draw-to-sign pad. Produces an SVG path in a 600×160 box. */
function SignaturePad({ onChange }: { onChange: (path: string) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const drawing = useRef(false);
  const pathRef = useRef("");
  const [path, setPath] = useState("");

  const pt = (e: PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  };
  const update = (p: string) => {
    pathRef.current = p;
    setPath(p);
    onChange(p);
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-black/20 bg-white">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="block h-[150px] w-full touch-none cursor-crosshair"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            update(`${pathRef.current}${pathRef.current ? " " : ""}M${pt(e)} L${pt(e)}`);
          }}
          onPointerMove={(e) => {
            if (drawing.current) update(`${pathRef.current} L${pt(e)}`);
          }}
          onPointerUp={() => (drawing.current = false)}
          onPointerCancel={() => (drawing.current = false)}
          aria-label="Signature pad: draw your signature"
          role="img"
        >
          <line x1="30" x2="570" y1="128" y2="128" stroke="rgba(0,0,0,0.15)" strokeDasharray="4 6" />
          {path && <path d={path} fill="none" stroke="black" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />}
        </svg>
        {!path && <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-black/35">Sign here with your finger, stylus or mouse</p>}
      </div>
      <button type="button" onClick={() => update("")} className="mt-2 text-[12.5px] text-black/50 underline-offset-2 hover:text-black hover:underline">
        Clear signature
      </button>
    </div>
  );
}

export function SignPanel({ sign, decline, changes, total, contractor, requested }: { sign: Action; decline: Action; changes: Action; total: string; contractor?: string | null; requested?: string | null }) {
  const [signState, signAction, signing] = useActionState(sign, undefined);
  const [declineState, declineAction, declining] = useActionState(decline, undefined);
  const [changeState, changeAction, changing] = useActionState(changes, undefined);
  const [sig, setSig] = useState("");
  const [mode, setMode] = useState<"sign" | "decline" | "changes">("sign");
  const [note, setNote] = useState("");
  // Controlled, so a failed attempt doesn't clear what the customer typed.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [agree, setAgree] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <section className="mx-auto mt-8 max-w-[860px] rounded-[18px] bg-white px-6 py-8 text-black sm:px-12 print:hidden">
      {mode === "sign" ? (
        <form action={signAction}>
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Accept and sign</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-black/60">{contractor
              ? `Signing makes this your agreement with ${contractor} for ${total}, with the payment schedule and terms above. ${contractor} will contact you about the deposit, and we'll schedule the site verification together.`
              : `Signing accepts this proposal for ${total}, its payment schedule and terms. We'll contact you to collect the deposit and schedule the site verification.`}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="text-[12.5px] text-black/60">Full name</span>
              <input name="name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={160} autoComplete="name" className="mt-1.5 h-11 w-full rounded-lg border border-black/20 px-3 text-[15px] outline-none focus:border-black" />
            </label>
            <label className="block">
              <span className="text-[12.5px] text-black/60">Email (optional)</span>
              <input name="email" value={email} onChange={(e) => setEmail(e.target.value)} type="email" maxLength={200} autoComplete="email" className="mt-1.5 h-11 w-full rounded-lg border border-black/20 px-3 text-[15px] outline-none focus:border-black" />
            </label>
          </div>
          <div className="mt-5">
            <SignaturePad onChange={setSig} />
            <input type="hidden" name="signature" value={sig} />
          </div>
          <label className="mt-5 flex items-start gap-3 text-[13.5px] leading-relaxed text-black/75">
            <input type="checkbox" name="agree" checked={agree} onChange={(e) => setAgree(e.target.checked)} required className="mt-1 h-4 w-4 accent-black" />
            <span>I have read this proposal and agree to its scope, price, payment schedule and terms. I agree that my electronic signature is as valid as a signature on paper.</span>
          </label>
          {signState?.error && <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{signState.error}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <button disabled={signing || !sig} className="inline-flex h-12 items-center rounded-full bg-black px-7 text-[14.5px] font-medium text-white disabled:opacity-40">
              {signing ? "Signing…" : "Sign proposal"}
            </button>
            <button type="button" onClick={() => setMode("changes")} className="text-[13.5px] text-black/55 hover:text-black">
              Request changes
            </button>
            <button type="button" onClick={() => setMode("decline")} className="text-[13.5px] text-black/55 hover:text-black">
              Decline instead
            </button>
          </div>
        </form>
      ) : mode === "changes" ? (
        <form action={changeAction}>
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Request changes</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-black/60">Tell us what to change (scope, selections, timing or budget). This proposal stays open; we&apos;ll send a revised version and the price may change with it.</p>
          {requested && !changeState?.ok && <p className="mt-4 rounded-lg border border-black/15 bg-black/[0.03] px-3 py-2 text-[13.5px] text-black/70">Your last request: {requested}</p>}
          {changeState?.ok ? (
            <p className="mt-5 rounded-lg border border-black/15 bg-black/[0.03] px-4 py-3 text-[14px]">Sent. The team has been notified and will follow up with a revised proposal.</p>
          ) : (
            <textarea name="note" value={note} onChange={(e) => setNote(e.target.value)} required rows={4} maxLength={4000} placeholder="For example: switch to the quartz countertop, remove the heated floor, start after March 1" className="mt-5 w-full rounded-lg border border-black/20 p-3 text-[15px] outline-none focus:border-black" />
          )}
          {changeState?.error && <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{changeState.error}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            {!changeState?.ok && (
              <button disabled={changing} className="inline-flex h-12 items-center rounded-full bg-black px-7 text-[14.5px] font-medium text-white disabled:opacity-40">
                {changing ? "Sending…" : "Send request"}
              </button>
            )}
            <button type="button" onClick={() => setMode("sign")} className="text-[13.5px] text-black/55 hover:text-black">
              Back to signing
            </button>
          </div>
        </form>
      ) : (
        <form action={declineAction}>
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Decline this proposal</h2>
          <p className="mt-2 text-[14px] leading-relaxed text-black/60">No problem. If something should change (scope, selections, budget), tell us and we&apos;ll send a revised proposal.</p>
          <textarea name="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={2000} placeholder="What would you like changed? (optional)" className="mt-5 w-full rounded-lg border border-black/20 p-3 text-[15px] outline-none focus:border-black" />
          {declineState?.error && <p className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-[13.5px] text-red-800">{declineState.error}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <button disabled={declining} className="inline-flex h-12 items-center rounded-full border border-black px-7 text-[14.5px] font-medium disabled:opacity-40">
              {declining ? "Sending…" : "Decline proposal"}
            </button>
            <button type="button" onClick={() => setMode("sign")} className="text-[13.5px] text-black/55 hover:text-black">
              Back to signing
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center rounded-full border border-white/25 px-5 text-[13px] text-white/80 hover:border-white hover:text-white">
      Print or save as PDF
    </button>
  );
}
