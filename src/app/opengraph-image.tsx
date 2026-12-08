import { ImageResponse } from "next/og";

export const alt = "See it before we build it. Remodeling designed in 3D.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#0a0a0a", color: "white", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72 }}>
        <div style={{ fontSize: 40, letterSpacing: -2 }}>modelcorp</div>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 104, lineHeight: 0.95, letterSpacing: -5 }}>
          <span>See it before</span>
          <span style={{ color: "#8a8a8a" }}>we build it.</span>
        </div>
        <div style={{ fontSize: 28, color: "#a0a0a0" }}>Kitchens · Bathrooms · Basements · Living spaces, designed in 3D</div>
      </div>
    ),
    size,
  );
}
