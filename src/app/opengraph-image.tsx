import { ImageResponse } from "next/og";
import { LOGO } from "@/components/ui/logoPaths";

export const alt = "ModelCorp. Smarter Homes. Better Living. Lasting Value.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0a0a0a", color: "white", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
        <svg width={420} height={(420 * LOGO.HT) / (LOGO.W + 16)} viewBox={`-8 0 ${LOGO.W + 16} ${LOGO.HT}`}>
          <defs>
            <linearGradient id="g" x1={LOGO.W * 0.27} y1="0" x2={LOGO.W} y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#c8a77a" stopOpacity="0" />
              <stop offset="0.35" stopColor="#c9a571" />
              <stop offset="1" stopColor="#e2b877" />
            </linearGradient>
          </defs>
          <path d={LOGO.word} fill="#f4f2ee" />
          <path d={LOGO.roof} fill="url(#g)" />
          <path d={LOGO.tag} fill="#f4f2ee" fillOpacity={0.8} />
          {LOGO.dots.map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r={LOGO.dotR} fill="#d9b072" />
          ))}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 96, lineHeight: 0.98, letterSpacing: -5 }}>
          <span>Smarter Homes.</span>
          <span>Better Living.</span>
          <span>Lasting Value.</span>
        </div>
        <div style={{ fontSize: 28, color: "#a0a0a0" }}>Remodeling · SmartLiving · Energy & efficiency</div>
      </div>
    ),
    size,
  );
}
