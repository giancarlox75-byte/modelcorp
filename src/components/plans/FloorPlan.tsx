import type { DesignScene, SceneObject } from "@/lib/design/types";

/**
 * 2D floor plan derived directly from the design scene (top-down, meters).
 * Used on the landing page, in the studio, and in the PDF project package.
 * Dimensions shown are whatever the scene holds; the caller labels whether
 * they are verified, manual or estimated.
 */

const fmt = (m: number, units: "imperial" | "metric") => {
  if (units === "metric") return `${m.toFixed(2)} m`;
  const totalIn = Math.round(m * 39.3701);
  return `${Math.floor(totalIn / 12)}′ ${totalIn % 12}″`;
};

function symbol(o: SceneObject, s: number, sw = 1.2) {
  const [w, , d] = o.size;
  const W = w * s;
  const D = d * s;
  const stroke = "currentColor";
  switch (o.kind) {
    case "tub_freestanding":
      return <ellipse cx={0} cy={0} rx={W / 2} ry={D / 2} fill="none" stroke={stroke} strokeWidth={sw} />;
    case "toilet":
      return (
        <g fill="none" stroke={stroke} strokeWidth={sw}>
          <rect x={-W / 2} y={-D / 2} width={W} height={D * 0.22} />
          <ellipse cx={0} cy={D * 0.12} rx={W / 2} ry={D * 0.36} />
        </g>
      );
    case "shower_walkin":
      return (
        <g fill="none" stroke={stroke} strokeWidth={sw}>
          <rect x={-W / 2} y={-D / 2} width={W} height={D} />
          <line x1={-W / 2} y1={-D / 2} x2={W / 2} y2={D / 2} strokeDasharray="3 4" strokeWidth={0.6} />
          <line x1={W / 2} y1={-D / 2} x2={-W / 2} y2={D / 2} strokeDasharray="3 4" strokeWidth={0.6} />
        </g>
      );
    case "pendant":
      return <circle r={W / 2} fill="none" stroke={stroke} strokeWidth={0.8} strokeDasharray="2 3" />;
    case "plant":
      return <circle r={W / 2} fill="none" stroke={stroke} strokeWidth={0.8} />;
    default:
      return <rect x={-W / 2} y={-D / 2} width={W} height={D} fill="none" stroke={stroke} strokeWidth={sw} />;
  }
}

export function FloorPlan({
  scene,
  units = "imperial",
  className = "",
  showLabels = true,
  selectedId,
  onSelect,
}: {
  scene: DesignScene;
  units?: "imperial" | "metric";
  className?: string;
  showLabels?: boolean;
  /** Interactive use (studio): highlight and pick fixtures. */
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
}) {
  const { width, depth } = scene.room;
  const s = 120; // px per meter
  const pad = 70;
  const W = width * s;
  const D = depth * s;
  const vbW = W + pad * 2;
  const vbH = D + pad * 2;
  const ox = pad + W / 2;
  const oy = pad + D / 2;
  const wall = 8;

  return (
    <svg viewBox={`0 0 ${vbW} ${vbH}`} className={className} role="img" aria-label="Floor plan">
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" stroke="currentColor" strokeWidth="1" opacity="0.5" />
        </pattern>
      </defs>
      {/* walls */}
      <rect x={pad - wall} y={pad - wall} width={W + wall * 2} height={D + wall * 2} fill="url(#hatch)" />
      <rect x={pad} y={pad} width={W} height={D} fill="var(--plan-bg, #0a0a0a)" stroke="currentColor" strokeWidth={1.2} onClick={onSelect ? () => onSelect(null) : undefined} />
      {/* door swing on front wall */}
      <g transform={`translate(${ox + 0.1 * s}, ${pad + D})`} fill="none" stroke="currentColor" strokeWidth={0.8}>
        <rect x={0} y={-1} width={0.8 * s} height={wall + 2} fill="var(--plan-bg, #0a0a0a)" stroke="none" />
        <line x1={0} y1={0} x2={0} y2={-0.8 * s} />
        <path d={`M 0 ${-0.8 * s} A ${0.8 * s} ${0.8 * s} 0 0 1 ${0.8 * s} 0`} strokeDasharray="3 3" />
      </g>

      {/* fixtures */}
      {scene.objects
        .filter((o) => !["mirror", "pendant", "plant"].includes(o.kind))
        .map((o) => (
          <g
            key={o.id}
            transform={`translate(${ox + o.position[0] * s}, ${oy + o.position[2] * s}) rotate(${(-o.rotationY * 180) / Math.PI})`}
            onClick={
              onSelect
                ? (e) => {
                    e.stopPropagation();
                    onSelect(o.id);
                  }
                : undefined
            }
            style={onSelect ? { cursor: "pointer" } : undefined}
          >
            {onSelect && (
              <rect x={(-o.size[0] * s) / 2} y={(-o.size[2] * s) / 2} width={o.size[0] * s} height={o.size[2] * s} fill={selectedId === o.id ? "currentColor" : "transparent"} opacity={0.08} />
            )}
            {symbol(o, s, selectedId === o.id ? 2.6 : 1.2)}
            {showLabels && (
              <text y={4} textAnchor="middle" fontSize={9} fontFamily="var(--font-mono)" fill="currentColor" opacity={0.75} letterSpacing="0.08em">
                {o.label.split(" ").slice(-1)[0].toUpperCase()}
              </text>
            )}
          </g>
        ))}

      {/* dimension lines */}
      <g stroke="currentColor" strokeWidth={0.7} fill="currentColor" fontFamily="var(--font-mono)" fontSize={10}>
        <line x1={pad} y1={pad - 34} x2={pad + W} y2={pad - 34} />
        <line x1={pad} y1={pad - 40} x2={pad} y2={pad - 28} />
        <line x1={pad + W} y1={pad - 40} x2={pad + W} y2={pad - 28} />
        <text x={pad + W / 2} y={pad - 42} textAnchor="middle" stroke="none" letterSpacing="0.06em">
          {fmt(width, units)}
        </text>
        <line x1={pad - 34} y1={pad} x2={pad - 34} y2={pad + D} />
        <line x1={pad - 40} y1={pad} x2={pad - 28} y2={pad} />
        <line x1={pad - 40} y1={pad + D} x2={pad - 28} y2={pad + D} />
        <text x={pad - 44} y={pad + D / 2} textAnchor="middle" stroke="none" transform={`rotate(-90 ${pad - 44} ${pad + D / 2})`} letterSpacing="0.06em">
          {fmt(depth, units)}
        </text>
      </g>
    </svg>
  );
}
