"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { FINISH_COLORS, type SceneObject } from "@/lib/design/types";

/**
 * Parametric fixture models. Each model is built from its SceneObject's size,
 * color and finish, so every property in the editor maps to real geometry.
 * Catalog products with a GLB asset (catalog_products.model_url) render
 * through <ProductModel> instead; these are the parametric fallbacks.
 */

interface FixtureProps {
  obj: SceneObject;
  clay?: boolean;
}

const CLAY = "#e4e4e2";

function useMats(obj: SceneObject, clay: boolean) {
  return useMemo(() => {
    const body = new THREE.MeshStandardMaterial({
      color: clay ? CLAY : obj.color,
      roughness: clay ? 0.9 : 0.45,
    });
    const ceramic = new THREE.MeshPhysicalMaterial({
      color: clay ? CLAY : "#f8f8f6",
      roughness: clay ? 0.9 : 0.12,
      clearcoat: clay ? 0 : 1,
      clearcoatRoughness: 0.15,
    });
    const metal = new THREE.MeshStandardMaterial({
      color: clay ? "#bdbdbb" : FINISH_COLORS[obj.finish],
      roughness: clay ? 0.8 : obj.finish === "matte_black" ? 0.6 : 0.22,
      metalness: clay ? 0 : 1,
    });
    const glass = new THREE.MeshPhysicalMaterial({
      color: "#ffffff",
      roughness: 0.04,
      transmission: 1,
      thickness: 0.01,
      transparent: true,
      opacity: clay ? 0.18 : 0.25,
      ior: 1.5,
    });
    return { body, ceramic, metal, glass };
  }, [obj.color, obj.finish, clay]);
}

function Vanity({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  const double = obj.kind === "vanity_double" || w >= 1.2;
  const floating = obj.kind === "vanity_floating";
  const top = 0.03;
  const sinks = double ? [-w / 4, w / 4] : [0];
  return (
    <group>
      <RoundedBox args={[w, h - top, d]} radius={0.012} smoothness={3} position={[0, (h - top) / 2, 0]} castShadow receiveShadow material={m.body} />
      {/* drawer reveals */}
      {[...Array(double ? 2 : 1)].map((_, i, arr) => (
        <mesh key={i} position={[(-w / 2) + (w / arr.length) * (i + 0.5), (h - top) / 2, d / 2 + 0.001]}>
          <planeGeometry args={[w / arr.length - 0.02, h - top - 0.04]} />
          <meshStandardMaterial color={clay ? "#d6d6d4" : new THREE.Color(obj.color).offsetHSL(0, 0, 0.04)} roughness={0.5} />
        </mesh>
      ))}
      {/* pulls */}
      {[...Array(double ? 2 : 1)].map((_, i, arr) => (
        <mesh key={`p${i}`} position={[(-w / 2) + (w / arr.length) * (i + 0.5), h - top - 0.06, d / 2 + 0.012]} material={m.metal} castShadow>
          <boxGeometry args={[Math.min(0.22, w / arr.length / 3), 0.012, 0.016]} />
        </mesh>
      ))}
      {/* countertop */}
      <mesh position={[0, h - top / 2, 0.005]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.01, top, d + 0.02]} />
        <meshPhysicalMaterial color={clay ? "#f0f0ee" : "#f3f2ef"} roughness={0.15} clearcoat={clay ? 0 : 0.6} />
      </mesh>
      {sinks.map((x) => (
        <group key={x} position={[x, h, 0.02]}>
          {/* undermount basin opening */}
          <mesh position={[0, 0.001, 0]} rotation-x={-Math.PI / 2}>
            <circleGeometry args={[Math.min(0.17, d * 0.32), 40]} />
            <meshStandardMaterial color={clay ? "#cfcfcd" : "#e9e9e6"} roughness={0.3} />
          </mesh>
          {/* faucet */}
          <mesh position={[0, 0.13, -d * 0.36]} material={m.metal} castShadow>
            <cylinderGeometry args={[0.012, 0.014, 0.26, 16]} />
          </mesh>
          <mesh position={[0, 0.255, -d * 0.36 + 0.06]} rotation-x={Math.PI / 2} material={m.metal} castShadow>
            <cylinderGeometry args={[0.01, 0.01, 0.13, 16]} />
          </mesh>
        </group>
      ))}
      {floating ? null : (
        <mesh position={[0, 0.04, d / 2 - 0.04]}>
          <boxGeometry args={[w - 0.04, 0.08, 0.02]} />
          <meshStandardMaterial color="#111" />
        </mesh>
      )}
    </group>
  );
}

function Mirror({ obj, clay = false }: FixtureProps) {
  const [w, h] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      <RoundedBox args={[w + 0.02, h + 0.02, 0.02]} radius={0.01} position={[0, h / 2, 0]} material={m.metal} castShadow />
      <mesh position={[0, h / 2, 0.011]}>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={clay ? "#c9c9c7" : "#dfe3e6"} roughness={clay ? 0.6 : 0.08} metalness={clay ? 0 : 0.85} envMapIntensity={2.2} />
      </mesh>
      {!clay && (
        <pointLight position={[0, -0.06, 0.12]} intensity={0.35} distance={1.6} color={cctColor(Number(obj.props?.cct ?? 3000))} />
      )}
    </group>
  );
}

function Shower({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      {/* low-profile pan */}
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <boxGeometry args={[w, 0.02, d]} />
        <meshStandardMaterial color={clay ? "#d0d0ce" : "#bdbcb8"} roughness={0.6} />
      </mesh>
      {/* linear drain */}
      <mesh position={[0, 0.021, d / 2 - 0.12]} material={m.metal}>
        <boxGeometry args={[w * 0.7, 0.003, 0.05]} />
      </mesh>
      {/* frameless glass panel on the open (front) side */}
      <mesh position={[-w * 0.15, h / 2, d / 2]} material={m.glass}>
        <boxGeometry args={[w * 0.7, h * 0.95, 0.01]} />
      </mesh>
      {/* glass return on the left side */}
      <mesh position={[-w / 2, h / 2, 0]} rotation-y={Math.PI / 2} material={m.glass}>
        <boxGeometry args={[d, h * 0.95, 0.01]} />
      </mesh>
      {/* glass profiles: floor channels and a vertical edge so the enclosure reads */}
      <mesh position={[-w * 0.15, 0.03, d / 2]} material={m.metal}>
        <boxGeometry args={[w * 0.7, 0.02, 0.025]} />
      </mesh>
      <mesh position={[-w / 2, 0.03, 0]} material={m.metal}>
        <boxGeometry args={[0.025, 0.02, d]} />
      </mesh>
      <mesh position={[-w / 2, h * 0.475 + 0.02, d / 2]} material={m.metal}>
        <boxGeometry args={[0.02, h * 0.95, 0.02]} />
      </mesh>
      <mesh position={[w * 0.2, h * 0.475 + 0.02, d / 2]} material={m.metal}>
        <boxGeometry args={[0.012, h * 0.95, 0.02]} />
      </mesh>
      {/* support bar */}
      <mesh position={[-w / 2, h * 0.96, d / 4]} rotation-x={Math.PI / 2} material={m.metal}>
        <cylinderGeometry args={[0.008, 0.008, d / 2, 12]} />
      </mesh>
      {/* rainfall head + arm */}
      <mesh position={[w / 2 - 0.25, h * 0.95, 0]} rotation-z={Math.PI / 2} material={m.metal}>
        <cylinderGeometry args={[0.01, 0.01, 0.5, 12]} />
      </mesh>
      <mesh position={[w / 2 - 0.45, h * 0.94, 0]} material={m.metal}>
        <cylinderGeometry args={[0.15, 0.15, 0.012, 40]} />
      </mesh>
      {/* valve */}
      <mesh position={[w / 2 - 0.02, 1.05, 0]} rotation-z={Math.PI / 2} material={m.metal}>
        <cylinderGeometry args={[0.05, 0.05, 0.02, 32]} />
      </mesh>
      {/* niche */}
      <mesh position={[w / 2 - 0.005, 1.35, -d * 0.2]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[0.5, 0.3]} />
        <meshStandardMaterial color={clay ? "#bcbcba" : "#8f8d89"} roughness={0.8} />
      </mesh>
      {/* bench */}
      {obj.props?.bench !== false && (
        <mesh position={[0, 0.23, -d / 2 + 0.2]} castShadow receiveShadow>
          <boxGeometry args={[w * 0.6, 0.46, 0.38]} />
          <meshStandardMaterial color={clay ? "#dcdcda" : "#efeeea"} roughness={0.35} />
        </mesh>
      )}
    </group>
  );
}

function FreestandingTub({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  const geom = useMemo(() => {
    // Lathe profile: outer wall up, rolled rim, inner wall down
    const pts: THREE.Vector2[] = [];
    const steps = 24;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      pts.push(new THREE.Vector2(0.38 + 0.12 * Math.sin(t * Math.PI * 0.5), t));
    }
    pts.push(new THREE.Vector2(0.5, 1.0), new THREE.Vector2(0.47, 1.0));
    for (let i = steps; i >= 2; i--) {
      const t = i / steps;
      pts.push(new THREE.Vector2(0.34 + 0.12 * Math.sin(t * Math.PI * 0.5), 0.08 + t * 0.92 - 0.04));
    }
    pts.push(new THREE.Vector2(0, 0.08));
    const g = new THREE.LatheGeometry(pts, 64);
    g.computeVertexNormals();
    return g;
  }, []);
  return (
    <group>
      <mesh geometry={geom} scale={[w, h, d]} castShadow receiveShadow material={m.ceramic} />
      {/* floor-mount filler */}
      <group position={[w / 2 + 0.12, 0, 0]}>
        <mesh position={[0, 0.45, 0]} material={m.metal} castShadow>
          <cylinderGeometry args={[0.016, 0.02, 0.9, 16]} />
        </mesh>
        <mesh position={[-0.08, 0.9, 0]} rotation-z={Math.PI / 2} material={m.metal}>
          <cylinderGeometry args={[0.012, 0.012, 0.18, 16]} />
        </mesh>
      </group>
    </group>
  );
}

function BuiltinTub({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      <RoundedBox args={[w, h, d]} radius={0.02} position={[0, h / 2, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={clay ? CLAY : "#e8e6e1"} roughness={0.4} />
      </RoundedBox>
      <RoundedBox args={[w - 0.14, 0.02, d - 0.14]} radius={0.008} position={[0, h - 0.009, 0]}>
        <meshStandardMaterial color={clay ? "#cfcfcd" : "#dcdad4"} roughness={0.2} />
      </RoundedBox>
      <mesh position={[0, h + 0.08, -d / 2 + 0.04]} material={m.metal}>
        <cylinderGeometry args={[0.012, 0.012, 0.16, 12]} />
      </mesh>
    </group>
  );
}

function Toilet({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      {/* wall-hung: in-wall carrier plate */}
      <mesh position={[0, 0.98, -d / 2 + 0.01]} material={m.metal}>
        <boxGeometry args={[0.24, 0.16, 0.012]} />
      </mesh>
      <RoundedBox args={[w, 0.32, d * 0.85]} radius={0.1} smoothness={4} position={[0, 0.42, 0.02]} material={m.ceramic} castShadow receiveShadow />
      <RoundedBox args={[w * 1.02, 0.025, d * 0.83]} radius={0.012} position={[0, 0.595, 0.02]} castShadow>
        <meshStandardMaterial color={clay ? "#dadad8" : "#fafaf8"} roughness={0.3} />
      </RoundedBox>
      <RoundedBox args={[w * 0.9, h - 0.6, 0.12]} radius={0.04} position={[0, 0.6 + (h - 0.6) / 2 - 0.05, -d / 2 + 0.06]} material={m.ceramic} castShadow />
    </group>
  );
}

function Pendant({ obj, clay = false }: FixtureProps) {
  const [w] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      <mesh position={[0, w / 2, 0]}>
        <sphereGeometry args={[w / 2, 40, 40]} />
        <meshStandardMaterial color={clay ? "#f2f2f0" : obj.color} emissive={clay ? "#000" : cctColor(Number(obj.props?.cct ?? 2700))} emissiveIntensity={clay || obj.props?.on === false ? 0 : 1.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, w + 0.4, 0]} material={m.metal}>
        <cylinderGeometry args={[0.004, 0.004, 0.8, 8]} />
      </mesh>
      {!clay && obj.props?.on !== false && (
        <pointLight position={[0, w / 2, 0]} intensity={1.6} distance={4} decay={2} color={cctColor(Number(obj.props?.cct ?? 2700))} />
      )}
    </group>
  );
}

function Plant({ obj, clay = false }: FixtureProps) {
  const [w, h] = obj.size;
  const leaves = useMemo(
    () =>
      [...Array(9)].map((_, i) => ({
        a: (i / 9) * Math.PI * 2,
        tilt: 0.35 + (i % 3) * 0.18,
        len: h * (0.5 + (i % 4) * 0.08),
      })),
    [h]
  );
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[w * 0.42, w * 0.34, 0.32, 32]} />
        <meshStandardMaterial color={clay ? "#d2d2d0" : "#2b2b2b"} roughness={0.8} />
      </mesh>
      {leaves.map((l, i) => (
        <mesh
          key={i}
          position={[Math.cos(l.a) * 0.04, 0.3 + l.len / 2, Math.sin(l.a) * 0.04]}
          rotation={[Math.sin(l.a) * l.tilt, 0, -Math.cos(l.a) * l.tilt]}
          castShadow
        >
          <capsuleGeometry args={[0.03, l.len, 4, 8]} />
          <meshStandardMaterial color={clay ? "#cacac8" : obj.color} roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

/** Approximate light color for a correlated color temperature (2700K warm to 4000K neutral). */
export function cctColor(cct: number) {
  if (cct <= 2700) return "#ffd9a8";
  if (cct <= 3000) return "#ffe3bd";
  if (cct <= 3500) return "#fff0dc";
  return "#f6f6ff";
}

function TowelWarmer({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  const bars = Math.max(3, Math.round(h / 0.11));
  return (
    <group>
      {[-w / 2, w / 2].map((x) => (
        <mesh key={x} position={[x, h / 2, 0]} material={m.metal} castShadow>
          <cylinderGeometry args={[0.012, 0.012, h, 12]} />
        </mesh>
      ))}
      {[...Array(bars)].map((_, i) => (
        <mesh key={i} position={[0, 0.03 + (i * (h - 0.06)) / (bars - 1), d * 0.2]} rotation-z={Math.PI / 2} material={m.metal} castShadow>
          <cylinderGeometry args={[0.008, 0.008, w, 10]} />
        </mesh>
      ))}
      {/* folded towel */}
      <RoundedBox args={[w * 0.82, h * 0.42, 0.035]} radius={0.012} position={[0, h * 0.62, d * 0.2 + 0.03]} castShadow>
        <meshStandardMaterial color={clay ? CLAY : obj.color} roughness={0.95} />
      </RoundedBox>
    </group>
  );
}

function Shelf({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  return (
    <group>
      <RoundedBox args={[w, h, d]} radius={0.006} position={[0, h / 2, 0]} material={m.body} castShadow receiveShadow />
      {/* styling: a small stack and a vessel, so scale reads at a glance */}
      <mesh position={[-w * 0.25, h + 0.05, 0]} castShadow>
        <boxGeometry args={[0.14, 0.1, d * 0.6]} />
        <meshStandardMaterial color={clay ? CLAY : "#f3f1ec"} roughness={0.95} />
      </mesh>
      <mesh position={[w * 0.22, h + 0.07, 0]} castShadow>
        <cylinderGeometry args={[0.035, 0.045, 0.14, 24]} />
        <meshStandardMaterial color={clay ? CLAY : "#9a8f80"} roughness={0.6} />
      </mesh>
    </group>
  );
}

function GenericBox({ obj, clay = false }: FixtureProps) {
  const [w, h, d] = obj.size;
  const m = useMats(obj, clay);
  return <RoundedBox args={[w, h, d]} radius={0.01} position={[0, h / 2, 0]} material={obj.kind === "towel_rack" ? m.metal : m.body} castShadow />;
}

export function Fixture(props: FixtureProps) {
  switch (props.obj.kind) {
    case "vanity_single":
    case "vanity_double":
    case "vanity_floating":
      return <Vanity {...props} />;
    case "mirror":
      return <Mirror {...props} />;
    case "shower_walkin":
      return <Shower {...props} />;
    case "tub_freestanding":
      return <FreestandingTub {...props} />;
    case "tub_builtin":
      return <BuiltinTub {...props} />;
    case "toilet":
      return <Toilet {...props} />;
    case "pendant":
      return <Pendant {...props} />;
    case "plant":
      return <Plant {...props} />;
    case "towel_rack":
      return <TowelWarmer {...props} />;
    case "shelf":
      return <Shelf {...props} />;
    default:
      return <GenericBox {...props} />;
  }
}
