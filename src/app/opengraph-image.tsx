import { ImageResponse } from "next/og";

export const alt = "ModelCorp. Smarter Homes. Better Living. Lasting Value.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0a0a0a", color: "white", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
        <div style={{ fontSize: 40, letterSpacing: -2 }}>modelcorp</div>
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
