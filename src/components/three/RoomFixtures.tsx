"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { FINISH_COLORS, type SceneObject } from "@/lib/design/types";

/**
 * Parametric models for kitchens, built-ins and furniture. Like the bathroom
 * fixtures, every model is built from the object's size, color, finish and
 * props, so the editor's controls map directly to geometry.
 */

interface P {
  obj: SceneObject;
  clay?: boolean;
}

const CLAY = "#e4e4e2";

export const COUNTER_COLORS: Record<string, { c: string; r: number }> = {
  quartz: { c: "#efeeea", r: 0.18 },
  marble: { c: "#f2f1ee", r: 0.12 },
  granite: { c: "#56534f", r: 0.2 },
  soapstone: { c: "#3d403f", r: 0.45 },
  butcher_block: { c: "#b48c62", r: 0.55 },
  laminate: { c: "#d9d6d0", r: 0.4 },
};

function useKit(obj: SceneObject, clay: boolean) {
  return useMemo(() => {
    const std = (color: string, roughness = 0.5, metalness = 0) => new THREE.MeshStandardMaterial({ color: clay ? CLAY : color, roughness: clay ? 0.9 : roughness, metalness: clay ? 0 : metalness });
    const counter = COUNTER_COLORS[String(obj.props?.counter ?? "quartz")] ?? COUNTER_COLORS.quartz;
    return {
      body: std(obj.color, 0.55),
      face: std(new THREE.Color(obj.color).offsetHSL(0, 0, 0.03).getStyle(), 0.5),
      groove: std(new THREE.Color(obj.color).offsetHSL(0, 0, -0.12).getStyle(), 0.7),
      metal: std(FINISH_COLORS[obj.finish], obj.finish === "matte_black" ? 0.6 : 0.25, 1),
      steel: std("#c9cbcd", 0.3, 0.9),
      dark: std("#151515", 0.35),
      counter: new THREE.MeshPhysicalMaterial({ color: clay ? "#f0f0ee" : counter.c, roughness: clay ? 0.9 : counter.r, clearcoat: clay ? 0 : counter.r < 0.3 ? 0.5 : 0 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#dfe7ea", roughness: 0.05, transmission: 0.8, transparent: true, opacity: 0.35 }),
      fabric: std(obj.color, 0.95),
      wood: std("#6b5a45", 0.6),
    };
  }, [obj.color, obj.finish, obj.props?.counter, clay]);
}

/** Door and drawer fronts with a shaker frame (or flat slab) and pulls. */
function Fronts({ w, h, y, z, cols, drawerTop, mats, slab }: { w: number; h: number; y: number; z: number; cols: number; drawerTop?: boolean; mats: ReturnType<typeof useKit>; slab?: boolean }) {
  const gap = 0.004;
  const items: { x: number; y: number; w: number; h: number; drawer: boolean }[] = [];
  const drawerH = drawerTop ? Math.min(0.17, h * 0.22) : 0;
  const cw = w / cols;
  for (let c = 0; c < cols; c++) {
    const x = -w / 2 + cw * (c + 0.5);
    if (drawerTop) items.push({ x, y: y + h - drawerH / 2, w: cw - gap, h: drawerH - gap, drawer: true });
    items.push({ x, y: y + (h - drawerH) / 2, w: cw - gap, h: h - drawerH - gap, drawer: false });
  }
  return (
    <group>
      {items.map((it, i) => (
        <group key={i} position={[it.x, it.y, z]}>
          <mesh material={mats.face}>
            <boxGeometry args={[it.w, it.h, 0.018]} />
          </mesh>
          {!slab && it.h > 0.12 && (
            <mesh position={[0, 0, 0.0095]} material={mats.groove}>
              <planeGeometry args={[it.w - 0.12, it.h - 0.12]} />
            </mesh>
          )}
          <mesh position={[it.drawer ? 0 : it.x < 0 || cols === 1 ? it.w / 2 - 0.05 : -it.w / 2 + 0.05, it.drawer ? 0 : it.h / 2 - 0.12, 0.022]} material={mats.metal}>
            <boxGeometry args={it.drawer ? [Math.min(0.2, it.w * 0.4), 0.012, 0.014] : [0.012, Math.min(0.16, it.h * 0.3), 0.014]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Countertop({ w, d, y, mats, overhangFront = 0.025, overhangBack = 0 }: { w: number; d: number; y: number; mats: ReturnType<typeof useKit>; overhangFront?: number; overhangBack?: number }) {
  const t = 0.03;
  return (
    <mesh position={[0, y + t / 2, (overhangFront - overhangBack) / 2]} material={mats.counter} castShadow receiveShadow>
      <boxGeometry args={[w + 0.01, t, d + overhangFront + overhangBack]} />
    </mesh>
  );
}

function SinkAndFaucet({ w, d, y, mats, apron }: { w: number; d: number; y: number; mats: ReturnType<typeof useKit>; apron?: boolean }) {
  const sw = Math.min(0.76, w - 0.15);
  return (
    <group>
      <mesh position={[0, y + 0.032, 0.03]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[sw, d * 0.6]} />
        <meshStandardMaterial color={apron ? "#f4f4f2" : "#8d9093"} roughness={0.3} metalness={apron ? 0 : 0.8} />
      </mesh>
      {apron && (
        <mesh position={[0, y - 0.1, d / 2 + 0.012]}>
          <boxGeometry args={[sw + 0.04, 0.22, 0.02]} />
          <meshStandardMaterial color="#f7f7f5" roughness={0.2} />
        </mesh>
      )}
      <mesh position={[0, y + 0.2, -d * 0.33]} material={mats.metal} castShadow>
        <cylinderGeometry args={[0.014, 0.018, 0.36, 16]} />
      </mesh>
      <mesh position={[0, y + 0.37, -d * 0.33 + 0.1]} rotation-x={Math.PI / 2} material={mats.metal}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 16]} />
      </mesh>
    </group>
  );
}

function BaseCabinet({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const kick = 0.1;
  const body = h - 0.03;
  const sink = obj.kind === "cabinet_sink";
  const cols = w > 0.55 ? 2 : 1;
  const slab = obj.props?.style === "slab";
  return (
    <group>
      <mesh position={[0, kick / 2, -0.04]} material={m.dark}>
        <boxGeometry args={[w - 0.01, kick, d - 0.08]} />
      </mesh>
      <mesh position={[0, kick + (body - kick) / 2, -0.01]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w - 0.004, body - kick, d - 0.02]} />
      </mesh>
      {obj.props?.drawers ? (
        [0, 1, 2].map((i) => {
          const fh = (body - kick) / 3;
          return (
            <group key={i}>
              <Fronts w={w} h={fh} y={kick + fh * i} z={d / 2 - 0.009} cols={1} mats={m} slab={slab} drawerTop={false} />
            </group>
          );
        })
      ) : (
        <Fronts w={w} h={body - kick} y={kick} z={d / 2 - 0.009} cols={cols} drawerTop={!sink} mats={m} slab={slab} />
      )}
      <Countertop w={w} d={d} y={body} mats={m} />
      {sink && <SinkAndFaucet w={w} d={d} y={body} mats={m} apron={!!obj.props?.apron} />}
    </group>
  );
}

function WallCabinet({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  if (obj.props?.open) {
    return (
      <group>
        {[0.02, h * 0.5, h - 0.02].map((y, i) => (
          <mesh key={i} position={[0, y, 0]} material={m.body} castShadow receiveShadow>
            <boxGeometry args={[w, 0.035, d]} />
          </mesh>
        ))}
        {[0.12, -0.18, 0.3].map((x, i) => (
          <mesh key={i} position={[x * w, 0.08 + (i % 2) * h * 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.1 + (i % 2) * 0.05, 20]} />
            <meshStandardMaterial color={clay ? CLAY : ["#efeeea", "#9a8f80", "#2b2b2b"][i]} roughness={0.5} />
          </mesh>
        ))}
      </group>
    );
  }
  const glass = !!obj.props?.glass;
  const cols = w > 0.55 ? 2 : 1;
  return (
    <group>
      <mesh position={[0, h / 2, -0.01]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w - 0.004, h, d - 0.02]} />
      </mesh>
      {glass ? (
        [...Array(cols)].map((_, i) => (
          <group key={i} position={[-w / 2 + (w / cols) * (i + 0.5), h / 2, d / 2 - 0.005]}>
            <mesh material={m.face}>
              <boxGeometry args={[w / cols - 0.004, h - 0.004, 0.018]} />
            </mesh>
            <mesh position={[0, 0, 0.0095]} material={m.glass}>
              <planeGeometry args={[w / cols - 0.1, h - 0.1]} />
            </mesh>
          </group>
        ))
      ) : (
        <Fronts w={w} h={h} y={0} z={d / 2 - 0.009} cols={cols} mats={m} slab={obj.props?.style === "slab"} />
      )}
    </group>
  );
}

function TallCabinet({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const oven = obj.kind === "cooktop_wall_oven";
  return (
    <group>
      <mesh position={[0, 0.05, -0.04]} material={m.dark}>
        <boxGeometry args={[w - 0.01, 0.1, d - 0.08]} />
      </mesh>
      <mesh position={[0, 0.1 + (h - 0.1) / 2, -0.01]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w - 0.004, h - 0.1, d - 0.02]} />
      </mesh>
      {oven ? (
        <>
          <Fronts w={w} h={0.55} y={0.1} z={d / 2 - 0.009} cols={1} mats={m} />
          {[0.68, 1.4].map((y) => (
            <group key={y} position={[0, y + 0.33, d / 2 - 0.005]}>
              <mesh material={m.steel}>
                <boxGeometry args={[w - 0.04, 0.68, 0.02]} />
              </mesh>
              <mesh position={[0, -0.04, 0.011]} material={m.dark}>
                <planeGeometry args={[w - 0.16, 0.42]} />
              </mesh>
              <mesh position={[0, 0.26, 0.03]} rotation-z={Math.PI / 2} material={m.steel}>
                <cylinderGeometry args={[0.01, 0.01, w - 0.2, 12]} />
              </mesh>
            </group>
          ))}
          <Fronts w={w} h={h - 2.08} y={2.08} z={d / 2 - 0.009} cols={1} mats={m} />
        </>
      ) : (
        <>
          <Fronts w={w} h={(h - 0.1) * 0.62} y={0.1} z={d / 2 - 0.009} cols={w > 0.55 ? 2 : 1} mats={m} />
          <Fronts w={w} h={(h - 0.1) * 0.38} y={0.1 + (h - 0.1) * 0.62} z={d / 2 - 0.009} cols={w > 0.55 ? 2 : 1} mats={m} />
        </>
      )}
    </group>
  );
}

function Island({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const seating = obj.props?.seating !== false;
  const over = seating ? 0.3 : 0.025;
  const cabD = d - over;
  const body = h - 0.03;
  const seats = Math.max(1, Math.floor(w / 0.65));
  return (
    <group>
      {/* cabinets face the back (the main run); seating overhang on the front */}
      <group position={[0, 0, -over / 2]}>
        <mesh position={[0, 0.05, 0]} material={m.dark}>
          <boxGeometry args={[w - 0.08, 0.1, cabD - 0.08]} />
        </mesh>
        <mesh position={[0, 0.1 + (body - 0.1) / 2, 0]} material={m.body} castShadow receiveShadow>
          <boxGeometry args={[w, body - 0.1, cabD]} />
        </mesh>
        <group rotation-y={Math.PI}>
          <Fronts w={w} h={body - 0.1} y={0.1} z={cabD / 2 + 0.009} cols={Math.max(2, Math.round(w / 0.6))} drawerTop mats={m} slab={obj.props?.style === "slab"} />
        </group>
      </group>
      <mesh position={[0, body + 0.015, 0]} material={m.counter} castShadow receiveShadow>
        <boxGeometry args={[w + 0.05, 0.03, d + 0.03]} />
      </mesh>
      {seating &&
        [...Array(seats)].map((_, i) => (
          <group key={i} position={[-w / 2 + (w / seats) * (i + 0.5), 0, d / 2 + 0.12]}>
            <mesh position={[0, 0.66, 0]} castShadow>
              <cylinderGeometry args={[0.19, 0.19, 0.05, 28]} />
              <meshStandardMaterial color={clay ? CLAY : "#2b2b2b"} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.33, 0]} material={m.metal}>
              <cylinderGeometry args={[0.02, 0.025, 0.64, 12]} />
            </mesh>
            <mesh position={[0, 0.02, 0]} material={m.metal}>
              <cylinderGeometry args={[0.17, 0.17, 0.02, 24]} />
            </mesh>
          </group>
        ))}
    </group>
  );
}

function Range({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const burners = w > 1.0 ? 6 : w > 0.85 ? 5 : 4;
  const cols = burners === 4 ? 2 : 3;
  return (
    <group>
      <mesh position={[0, h / 2 - 0.01, 0]} material={m.steel} castShadow receiveShadow>
        <boxGeometry args={[w - 0.004, h - 0.02, d]} />
      </mesh>
      <mesh position={[0, h - 0.005, 0]} material={m.dark}>
        <boxGeometry args={[w - 0.02, 0.012, d - 0.04]} />
      </mesh>
      {[...Array(cols * 2)].slice(0, burners === 5 ? 6 : burners).map((_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        return (
          <mesh key={i} position={[-w / 2 + (w / cols) * (c + 0.5), h + 0.004, r === 0 ? -d * 0.2 : d * 0.18]} rotation-x={-Math.PI / 2}>
            <ringGeometry args={[0.045, 0.085, 24]} />
            <meshStandardMaterial color={clay ? "#bbb" : "#2f2f2f"} roughness={0.5} />
          </mesh>
        );
      })}
      {/* oven door with window, handle, knobs */}
      <group position={[0, h * 0.42, d / 2 + 0.01]}>
        <mesh material={m.steel}>
          <boxGeometry args={[w - 0.04, h * 0.6, 0.02]} />
        </mesh>
        <mesh position={[0, -0.03, 0.011]} material={m.dark}>
          <planeGeometry args={[w * 0.7, h * 0.32]} />
        </mesh>
        <mesh position={[0, h * 0.25, 0.035]} rotation-z={Math.PI / 2} material={m.steel}>
          <cylinderGeometry args={[0.011, 0.011, w * 0.8, 12]} />
        </mesh>
      </group>
      {[...Array(burners)].map((_, i) => (
        <mesh key={i} position={[-w / 2 + (w / burners) * (i + 0.5), h - 0.08, d / 2 + 0.02]} rotation-x={Math.PI / 2} material={m.dark}>
          <cylinderGeometry args={[0.02, 0.02, 0.03, 16]} />
        </mesh>
      ))}
    </group>
  );
}

function Fridge({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const panel = !!obj.props?.panel;
  const front = panel ? m.face : m.steel;
  const freezerH = h * 0.3;
  return (
    <group>
      <mesh position={[0, h / 2, -0.01]} material={panel ? m.body : m.steel} castShadow receiveShadow>
        <boxGeometry args={[w - 0.004, h, d - 0.02]} />
      </mesh>
      {[-w / 4, w / 4].map((x) => (
        <group key={x}>
          <mesh position={[x, freezerH + (h - freezerH) / 2, d / 2 - 0.005]} material={front}>
            <boxGeometry args={[w / 2 - 0.006, h - freezerH - 0.008, 0.03]} />
          </mesh>
          <mesh position={[x < 0 ? -0.04 : 0.04, freezerH + (h - freezerH) * 0.55, d / 2 + 0.04]} material={panel ? m.metal : m.steel}>
            <cylinderGeometry args={[0.012, 0.012, (h - freezerH) * 0.5, 12]} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, freezerH / 2, d / 2 - 0.005]} material={front}>
        <boxGeometry args={[w - 0.006, freezerH - 0.008, 0.03]} />
      </mesh>
      <mesh position={[0, freezerH - 0.07, d / 2 + 0.04]} rotation-z={Math.PI / 2} material={panel ? m.metal : m.steel}>
        <cylinderGeometry args={[0.012, 0.012, w * 0.6, 12]} />
      </mesh>
    </group>
  );
}

function Dishwasher({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  return (
    <group>
      <mesh position={[0, 0.05, -0.04]} material={m.dark}>
        <boxGeometry args={[w - 0.01, 0.1, d - 0.08]} />
      </mesh>
      <mesh position={[0, 0.1 + (h - 0.13) / 2, 0]} material={m.steel} castShadow>
        <boxGeometry args={[w - 0.006, h - 0.13, d - 0.01]} />
      </mesh>
      <mesh position={[0, h - 0.1, d / 2 + 0.02]} rotation-z={Math.PI / 2} material={m.steel}>
        <cylinderGeometry args={[0.01, 0.01, w * 0.8, 12]} />
      </mesh>
      {/* the countertop continues over the dishwasher */}
      <Countertop w={w} d={d} y={h} mats={m} />
    </group>
  );
}

function Hood({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  return (
    <group>
      <mesh position={[0, 0.06, 0]} material={m.steel} castShadow>
        <boxGeometry args={[w, 0.12, d]} />
      </mesh>
      <mesh position={[0, 0.12 + (h - 0.12) / 2, -d / 2 + d * 0.22]} material={m.steel} castShadow>
        <boxGeometry args={[w * 0.4, h - 0.12, d * 0.44]} />
      </mesh>
      <mesh position={[0, 0.001, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[w - 0.06, d - 0.06]} />
        <meshStandardMaterial color="#555" roughness={0.6} />
      </mesh>
    </group>
  );
}

function Shelving({ w, h, d, mats, y0 = 0, rows = 5 }: { w: number; h: number; d: number; mats: ReturnType<typeof useKit>; y0?: number; rows?: number }) {
  const books = useMemo(() => [...Array(rows - 1)].map((_, r) => [...Array(5)].map((__, i) => ({ x: ((i * 37 + r * 17) % 100) / 100 - 0.5, n: 4 + ((i + r) % 5), c: ["#9a8f80", "#3b4a42", "#efeeea", "#6b5a45", "#2c3646"][(i + r) % 5] }))), [rows]);
  return (
    <group position={[0, y0, 0]}>
      {[-w / 2 + 0.01, w / 2 - 0.01].map((x) => (
        <mesh key={x} position={[x, h / 2, 0]} material={mats.body} castShadow>
          <boxGeometry args={[0.02, h, d]} />
        </mesh>
      ))}
      <mesh position={[0, h / 2, -d / 2 + 0.005]} material={mats.groove}>
        <boxGeometry args={[w, h, 0.01]} />
      </mesh>
      {[...Array(rows + 1)].map((_, r) => (
        <mesh key={r} position={[0, (h / rows) * r + 0.01, 0]} material={mats.body} castShadow receiveShadow>
          <boxGeometry args={[w, 0.025, d]} />
        </mesh>
      ))}
      {books.map((row, r) =>
        row.slice(0, Math.max(1, Math.floor(w / 0.6))).map((b, i) => (
          <mesh key={`${r}-${i}`} position={[b.x * (w - 0.3), (h / rows) * (r + 1) + 0.02 + 0.11, 0]} castShadow>
            <boxGeometry args={[0.025 * b.n, 0.22, d * 0.7]} />
            <meshStandardMaterial color={b.c} roughness={0.8} />
          </mesh>
        ))
      )}
    </group>
  );
}

function BuiltinShelves({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const base = 0.75;
  return (
    <group>
      <mesh position={[0, base / 2, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, base, d]} />
      </mesh>
      <Fronts w={w} h={base - 0.08} y={0.08} z={d / 2 + 0.001} cols={Math.max(2, Math.round(w / 0.6))} mats={m} />
      <Shelving w={w} h={h - base} d={d * 0.85} mats={m} y0={base} rows={Math.max(2, Math.round((h - base) / 0.4))} />
    </group>
  );
}

function MediaWall({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const tvIn = Number(obj.props?.tvSize ?? 65);
  const tvW = Math.min(w * 0.6, tvIn * 0.0254 * 0.8716);
  const tvH = tvW * 0.5625;
  const side = (w - tvW - 0.3) / 2;
  const base = 0.55;
  return (
    <group>
      <mesh position={[0, base / 2, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, base, d]} />
      </mesh>
      <Fronts w={w} h={base - 0.06} y={0.06} z={d / 2 + 0.001} cols={Math.max(2, Math.round(w / 0.6))} mats={m} slab />
      {side > 0.3 &&
        [-1, 1].map((s) => (
          <group key={s} position={[s * (w / 2 - side / 2), 0, -d * 0.1]}>
            <Shelving w={side} h={h - base} d={d * 0.7} mats={m} y0={base} rows={Math.max(2, Math.round((h - base) / 0.4))} />
          </group>
        ))}
      <mesh position={[0, base + 0.25 + tvH / 2, -d / 2 + 0.05]}>
        <boxGeometry args={[tvW, tvH, 0.03]} />
        <meshStandardMaterial color={clay ? "#bdbdbb" : "#0b0b0c"} roughness={0.2} metalness={0.4} />
      </mesh>
    </group>
  );
}

function Fireplace({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const fw = Math.min(w - 0.3, 1.0);
  return (
    <group>
      <mesh position={[0, h / 2, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      <mesh position={[0, 0.5, d / 2 + 0.002]} material={m.dark}>
        <planeGeometry args={[fw, 0.45]} />
      </mesh>
      {!clay && (
        <mesh position={[0, 0.38, d / 2 + 0.004]}>
          <planeGeometry args={[fw * 0.8, 0.12]} />
          <meshStandardMaterial color="#ff8a3d" emissive="#ff6a1a" emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      )}
      <mesh position={[0, 1.05, d / 2 + 0.06]} castShadow material={m.wood}>
        <boxGeometry args={[w + 0.1, 0.08, 0.16]} />
      </mesh>
    </group>
  );
}

function ClosetSystem({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const bays = Math.max(2, Math.round(w / 0.75));
  const bw = w / bays;
  const clothes = ["#e9e4da", "#444442", "#9a8f80", "#2c3646", "#b9846a", "#f6f5f2"];
  return (
    <group>
      {[...Array(bays + 1)].map((_, i) => (
        <mesh key={i} position={[-w / 2 + bw * i, h / 2, 0]} material={m.body} castShadow>
          <boxGeometry args={[0.02, h, d]} />
        </mesh>
      ))}
      <mesh position={[0, h - 0.01, 0]} material={m.body}>
        <boxGeometry args={[w, 0.02, d]} />
      </mesh>
      {[...Array(bays)].map((_, b) => {
        const x = -w / 2 + bw * (b + 0.5);
        if (b % 2 === 1)
          return (
            <group key={b} position={[x, 0, 0]}>
              <Fronts w={bw - 0.02} h={0.8} y={0} z={d / 2 - 0.01} cols={1} mats={m} slab />
              {[1.1, 1.5, 1.9].map((y) => (
                <mesh key={y} position={[0, y, 0]} material={m.body}>
                  <boxGeometry args={[bw - 0.02, 0.02, d]} />
                </mesh>
              ))}
            </group>
          );
        return (
          <group key={b} position={[x, 0, 0]}>
            <mesh position={[0, h - 0.35, 0]} rotation-z={Math.PI / 2} material={m.metal}>
              <cylinderGeometry args={[0.012, 0.012, bw - 0.04, 12]} />
            </mesh>
            {[...Array(5)].map((_, i) => (
              <mesh key={i} position={[-bw / 2 + 0.1 + i * ((bw - 0.2) / 4), h - 0.35 - 0.5, 0]} castShadow>
                <boxGeometry args={[0.04, 0.95, d * 0.75]} />
                <meshStandardMaterial color={clay ? CLAY : clothes[(i + b) % clothes.length]} roughness={0.95} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

function WetBar({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const base = 0.91;
  return (
    <group>
      <mesh position={[0, 0.05, -0.04]} material={m.dark}>
        <boxGeometry args={[w - 0.01, 0.1, d - 0.08]} />
      </mesh>
      <mesh position={[0, 0.1 + (base - 0.13) / 2, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, base - 0.13, d]} />
      </mesh>
      <Fronts w={w} h={base - 0.13} y={0.1} z={d / 2 + 0.001} cols={Math.max(2, Math.round(w / 0.6))} drawerTop mats={m} slab={obj.props?.style === "slab"} />
      <Countertop w={w} d={d} y={base - 0.03} mats={m} />
      <SinkAndFaucet w={Math.min(0.6, w / 3)} d={d} y={base - 0.03} mats={m} />
      {h > 1.6 &&
        [1.45, 1.8].map((y) => (
          <mesh key={y} position={[0, y, -d / 2 + 0.15]} material={m.wood} castShadow>
            <boxGeometry args={[w * 0.9, 0.035, 0.28]} />
          </mesh>
        ))}
    </group>
  );
}

function RecessedLight({ obj, clay = false }: P) {
  const [w] = obj.size;
  const cct = Number(obj.props?.cct ?? 2700);
  const color = cct <= 2700 ? "#ffd9a8" : cct <= 3000 ? "#ffe3bd" : cct <= 3500 ? "#fff0dc" : "#f6f6ff";
  return (
    <group>
      <mesh position={[0, 0.02, 0]} rotation-x={Math.PI / 2}>
        <circleGeometry args={[w / 2, 32]} />
        <meshStandardMaterial color={clay ? "#f2f2f0" : "#ffffff"} emissive={clay ? "#000" : color} emissiveIntensity={clay || obj.props?.on === false ? 0 : 2} toneMapped={false} />
      </mesh>
      {!clay && obj.props?.on !== false && <pointLight position={[0, -0.1, 0]} intensity={0.9} distance={3.5} decay={2} color={color} />}
    </group>
  );
}

/* ───────────── furniture (staging, unpriced) ───────────── */

function Sofa({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const arm = Math.min(0.2, w * 0.1);
  const seatH = 0.44;
  const cushions = Math.max(1, Math.round((w - arm * 2) / 0.75));
  const cw = (w - arm * 2) / cushions;
  return (
    <group>
      <RoundedBox args={[w, seatH - 0.12, d]} radius={0.04} position={[0, 0.06 + (seatH - 0.12) / 2, 0]} material={m.fabric} castShadow receiveShadow />
      <RoundedBox args={[w, h - 0.06, 0.2]} radius={0.06} position={[0, 0.06 + (h - 0.06) / 2, -d / 2 + 0.1]} material={m.fabric} castShadow />
      {[-1, 1].map((s) => (
        <RoundedBox key={s} args={[arm, 0.62, d]} radius={0.06} position={[s * (w / 2 - arm / 2), 0.06 + 0.31, 0]} material={m.fabric} castShadow />
      ))}
      {[...Array(cushions)].map((_, i) => (
        <RoundedBox key={i} args={[cw - 0.02, 0.14, d - 0.24]} radius={0.05} position={[-w / 2 + arm + cw * (i + 0.5), seatH + 0.0, 0.1]} material={m.fabric} castShadow />
      ))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx, sz])).map(([sx, sz], i) => (
        <mesh key={i} position={[sx * (w / 2 - 0.08), 0.03, sz * (d / 2 - 0.08)]} material={m.wood}>
          <cylinderGeometry args={[0.02, 0.02, 0.06, 8]} />
        </mesh>
      ))}
    </group>
  );
}

function Table({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const top = useMemo(() => new THREE.MeshStandardMaterial({ color: clay ? CLAY : obj.color, roughness: 0.5 }), [obj.color, clay]);
  const chairs = obj.kind === "dining_table" ? Math.max(2, Math.floor(w / 0.6)) : 0;
  return (
    <group>
      <RoundedBox args={[w, 0.04, d]} radius={0.01} position={[0, h - 0.02, 0]} material={top} castShadow receiveShadow />
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx, sz])).map(([sx, sz], i) => (
        <mesh key={i} position={[sx * (w / 2 - 0.06), (h - 0.04) / 2, sz * (d / 2 - 0.06)]} material={obj.kind === "desk" ? m.metal : top} castShadow>
          <boxGeometry args={[0.04, h - 0.04, 0.04]} />
        </mesh>
      ))}
      {[...Array(chairs)].flatMap((_, i) =>
        [-1, 1].map((s) => (
          <group key={`${i}${s}`} position={[-w / 2 + (w / chairs) * (i + 0.5), 0, s * (d / 2 + 0.2)]} rotation-y={s > 0 ? Math.PI : 0}>
            <mesh position={[0, 0.45, 0]} castShadow>
              <boxGeometry args={[0.42, 0.04, 0.42]} />
              <meshStandardMaterial color={clay ? CLAY : "#2b2b2b"} roughness={0.6} />
            </mesh>
            <mesh position={[0, 0.7, -0.19]} castShadow>
              <boxGeometry args={[0.42, 0.45, 0.03]} />
              <meshStandardMaterial color={clay ? CLAY : "#2b2b2b"} roughness={0.6} />
            </mesh>
            {[-1, 1].flatMap((lx) => [-1, 1].map((lz) => [lx, lz])).map(([lx, lz], k) => (
              <mesh key={k} position={[lx * 0.18, 0.22, lz * 0.18]}>
                <boxGeometry args={[0.03, 0.44, 0.03]} />
                <meshStandardMaterial color={clay ? CLAY : "#2b2b2b"} roughness={0.6} />
              </mesh>
            ))}
          </group>
        ))
      )}
    </group>
  );
}

function Bed({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: clay ? CLAY : "#6b5a45", roughness: 0.6 }), [clay]);
  return (
    <group>
      <mesh position={[0, 0.17, 0]} material={frame} castShadow receiveShadow>
        <boxGeometry args={[w + 0.06, 0.26, d]} />
      </mesh>
      <RoundedBox args={[w, 0.25, d - 0.08]} radius={0.05} position={[0, 0.42, 0.04]} castShadow>
        <meshStandardMaterial color={clay ? CLAY : "#f6f5f2"} roughness={0.95} />
      </RoundedBox>
      <RoundedBox args={[w + 0.04, 0.06, d * 0.62]} radius={0.03} position={[0, 0.56, d * 0.19]} material={m.fabric} castShadow />
      <RoundedBox args={[w + 0.1, h, 0.08]} radius={0.03} position={[0, h / 2, -d / 2 + 0.04]} material={frame} castShadow />
      {(w > 1.3 ? [-w / 4, w / 4] : [0]).map((x) => (
        <RoundedBox key={x} args={[Math.min(0.7, w / 2 - 0.1), 0.14, 0.38]} radius={0.06} position={[x, 0.62, -d / 2 + 0.32]} castShadow>
          <meshStandardMaterial color={clay ? CLAY : "#ffffff"} roughness={0.95} />
        </RoundedBox>
      ))}
    </group>
  );
}

function Case({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  const m = useKit(obj, clay);
  const rows = obj.kind === "nightstand" ? 2 : Math.max(3, Math.round(h / 0.25));
  const cols = w > 1.0 ? 2 : 1;
  return (
    <group>
      <mesh position={[0, 0.06 + (h - 0.06) / 2, 0]} material={m.body} castShadow receiveShadow>
        <boxGeometry args={[w, h - 0.06, d]} />
      </mesh>
      {[...Array(rows)].map((_, r) => (
        <Fronts key={r} w={w} h={(h - 0.06) / rows} y={0.06 + ((h - 0.06) / rows) * r} z={d / 2 + 0.001} cols={cols} mats={m} slab drawerTop={false} />
      ))}
      {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => [sx, sz])).map(([sx, sz], i) => (
        <mesh key={i} position={[sx * (w / 2 - 0.04), 0.03, sz * (d / 2 - 0.04)]} material={m.metal}>
          <cylinderGeometry args={[0.012, 0.012, 0.06, 8]} />
        </mesh>
      ))}
    </group>
  );
}

function Tv({ obj, clay = false }: P) {
  const [w, h, d] = obj.size;
  return (
    <mesh position={[0, h / 2, 0]} castShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color={clay ? "#bdbdbb" : "#0b0b0c"} roughness={0.2} metalness={0.4} />
    </mesh>
  );
}

function Rug({ obj, clay = false }: P) {
  const [w, , d] = obj.size;
  return (
    <group>
      <mesh position={[0, 0.006, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial color={clay ? "#dcdcda" : obj.color} roughness={1} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh position={[0, 0.007, 0]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[Math.min(w, d) * 0.42, Math.min(w, d) * 0.44, 4, 1, Math.PI / 4]} />
        <meshStandardMaterial color={clay ? "#cfcfcd" : new THREE.Color(obj.color).offsetHSL(0, 0, -0.15)} roughness={1} />
      </mesh>
    </group>
  );
}

/** Renders the room-type models; returns null for kinds handled elsewhere. */
export function RoomFixture(props: P) {
  switch (props.obj.kind) {
    case "cabinet_base":
    case "cabinet_sink":
      return <BaseCabinet {...props} />;
    case "cabinet_wall":
      return <WallCabinet {...props} />;
    case "cabinet_tall":
    case "cooktop_wall_oven":
      return <TallCabinet {...props} />;
    case "island":
      return <Island {...props} />;
    case "range":
      return <Range {...props} />;
    case "fridge":
      return <Fridge {...props} />;
    case "dishwasher":
      return <Dishwasher {...props} />;
    case "range_hood":
      return <Hood {...props} />;
    case "builtin_shelves":
      return <BuiltinShelves {...props} />;
    case "media_wall":
      return <MediaWall {...props} />;
    case "fireplace":
      return <Fireplace {...props} />;
    case "closet_system":
      return <ClosetSystem {...props} />;
    case "wet_bar":
      return <WetBar {...props} />;
    case "recessed_light":
      return <RecessedLight {...props} />;
    case "sofa":
    case "armchair":
      return <Sofa {...props} />;
    case "coffee_table":
    case "dining_table":
    case "desk":
      return <Table {...props} />;
    case "bed":
      return <Bed {...props} />;
    case "nightstand":
    case "dresser":
      return <Case {...props} />;
    case "tv":
      return <Tv {...props} />;
    case "rug":
      return <Rug {...props} />;
    default:
      return null;
  }
}
