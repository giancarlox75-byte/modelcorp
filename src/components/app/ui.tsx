import Link from "next/link";
import type { ReactNode } from "react";

export function relTime(iso: string, now = Date.now()) {
  const s = Math.round((now - new Date(iso).getTime()) / 1000);
  const fut = s < 0;
  const a = Math.abs(s);
  const f = (n: number, u: string) => (fut ? `in ${n}${u}` : `${n}${u} ago`);
  if (a < 60) return fut ? "soon" : "just now";
  if (a < 3600) return f(Math.round(a / 60), "m");
  if (a < 86400) return f(Math.round(a / 3600), "h");
  if (a < 86400 * 7) return f(Math.round(a / 86400), "d");
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function PageHeader({ eyebrow, title, sub, action }: { eyebrow: string; title: ReactNode; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-6">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="display mt-4 text-[clamp(2.3rem,4.6vw,3.9rem)]">{title}</h1>
        {sub && <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/50">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function PrimaryLink({ href, children, className = "" }: { href: string; children: ReactNode; className?: string }) {
  return (
    <Link href={href} className={`group inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[14px] font-medium text-black transition-transform active:scale-[0.98] ${className}`}>
      {children}
      <span className="transition-transform duration-300 group-hover:translate-x-0.5">→</span>
    </Link>
  );
}

export function Card({ children, className = "", pad = true }: { children: ReactNode; className?: string; pad?: boolean }) {
  return <div className={`rounded-[22px] border border-line bg-ink-2 ${pad ? "p-6 md:p-7" : ""} ${className}`}>{children}</div>;
}

export function CardHeader({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="mb-5 flex items-baseline justify-between gap-4">
      <p className="eyebrow">{label}</p>
      {right && <div className="font-mono text-[11px] text-white/45">{right}</div>}
    </div>
  );
}

export function Stat({ label, value, note, href }: { label: string; value: ReactNode; note?: ReactNode; href?: string }) {
  const body = (
    <>
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-white/40">{label}</p>
      <p className="mt-3 text-[34px] leading-none tracking-[-0.035em] tabular-nums">{value}</p>
      {note && <p className="mt-2.5 text-[12px] text-white/40">{note}</p>}
    </>
  );
  const cls = "block bg-ink-2 px-5 py-5 md:px-6 md:py-6";
  return href ? (
    <Link href={href} className={`${cls} transition-colors hover:bg-ink-3`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function StatGrid({ children, cols = 4 }: { children: ReactNode; cols?: 3 | 4 }) {
  return <div className={`grid grid-cols-2 gap-px overflow-hidden rounded-[22px] border border-line bg-line ${cols === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>{children}</div>;
}

export function Pill({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "solid" | "warn" | "ok" }) {
  const t = {
    default: "border-line-strong text-white/60",
    solid: "border-white bg-white text-black",
    warn: "border-amber-300/30 bg-amber-300/10 text-amber-200",
    ok: "border-emerald-300/25 bg-emerald-300/10 text-emerald-200",
  }[tone];
  return <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.1em] ${t}`}>{children}</span>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center">
      <p className="text-[16px] tracking-tight">{title}</p>
      {children && <p className="mx-auto mt-2 max-w-sm text-[13px] leading-relaxed text-white/45">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/** Circular progress, 0–100. */
export function Ring({ pct, size = 56, stroke = 3, label }: { pct: number; size?: number; stroke?: number; label?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#fff" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      <span className="absolute font-mono text-[11px] tabular-nums">{label ?? `${pct}%`}</span>
    </div>
  );
}
