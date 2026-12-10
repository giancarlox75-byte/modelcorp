import Link from "next/link";
import { useId } from "react";
import { LOGO } from "./logoPaths";

export const GOLD = "#d9b072";

/**
 * The ModelCorp logo: lowercase wordmark under a gold roofline.
 * Letters use currentColor, so set the text color for light or dark grounds.
 * Sized by font-size (height ≈ 1.25em) unless svgClassName overrides it.
 */
export function Logo({ tagline = false, className = "", title = "modelcorp" }: { tagline?: boolean; className?: string; title?: string }) {
  const gid = `mc-roof-${useId().replace(/[^a-zA-Z0-9-]/g, "")}`;
  const pad = 8;
  const h = tagline ? LOGO.HT : LOGO.H;
  return (
    <svg viewBox={`${-pad} 0 ${LOGO.W + pad * 2} ${h}`} className={className} role="img" aria-label={title} fill="currentColor">
      <defs>
        <linearGradient id={gid} x1={LOGO.W * 0.27} y1="0" x2={LOGO.W} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#c8a77a" stopOpacity="0" />
          <stop offset="0.35" stopColor="#c9a571" />
          <stop offset="1" stopColor="#e2b877" />
        </linearGradient>
      </defs>
      <path d={LOGO.word} />
      <path d={LOGO.roof} fill={`url(#${gid})`} />
      {tagline && (
        <>
          <path d={LOGO.tag} fillOpacity={0.8} />
          {LOGO.dots.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={LOGO.dotR} fill={GOLD} />
          ))}
        </>
      )}
    </svg>
  );
}

export function Wordmark({
  className = "",
  href = "/",
  tagline = false,
  svgClassName = "h-[1.25em] w-auto",
}: {
  className?: string;
  href?: string;
  tagline?: boolean;
  svgClassName?: string;
}) {
  return (
    <Link href={href} className={`inline-block leading-none ${className}`} aria-label="modelcorp home">
      <Logo tagline={tagline} className={svgClassName} />
    </Link>
  );
}
