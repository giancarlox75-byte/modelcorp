"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { RoomSpec, SurfaceSpec } from "@/lib/design/types";
import { surfaceTexture } from "./textures";

function useSurfaceMaterial(spec: SurfaceSpec, wMeters: number, hMeters: number, clay: boolean) {
  return useMemo(() => {
    // polygonOffset keeps finish surfaces from z-fighting with the structure behind them
    const base = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 };
    if (clay) return new THREE.MeshStandardMaterial({ color: "#d8d8d6", roughness: 0.92, ...base });
    const t = surfaceTexture(spec.material, spec.color, spec.tileSize);
    const map = t.map.clone();
    map.needsUpdate = true;
    map.repeat.set(wMeters / t.repeatMeters, hMeters / t.repeatMeters);
    return new THREE.MeshPhysicalMaterial({
      map,
      roughness: t.roughness,
      metalness: 0,
      clearcoat: t.roughness < 0.3 ? 0.6 : 0,
      clearcoatRoughness: 0.2,
      ...base,
    });
  }, [spec.material, spec.color, spec.tileSize, wMeters, hMeters, clay]);
}

/**
 * Room shell: floor, back wall and right (wet) wall. The two walls facing the
 * camera are cut away, dollhouse-style, so the room reads from any orbit angle.
 * Includes a window with daylight on the wet wall and baseboards on painted walls.
 */
export function RoomShell({ room, clay = false, enclosed = false }: { room: RoomSpec; clay?: boolean; enclosed?: boolean }) {
  const { width: W, depth: D, height: H } = room;
  const floorMat = useSurfaceMaterial(room.floor, W, D, clay);
  const wallMat = useSurfaceMaterial(room.walls, W, H, clay);
  const accent = room.accentWall ?? room.walls;
  const accentMat = useSurfaceMaterial(accent, D, H, clay);
  // Bathrooms: the right wall is the tiled wet wall. Kitchens: a backsplash band
  // on the back wall. Other rooms: the back wall is the accent wall.
  const bath = room.type === "bathroom";
  const kitchen = room.type === "kitchen";
  const backAccentMat = useSurfaceMaterial(accent, W, H, clay);
  const splashMat = useSurfaceMaterial(accent, W, 0.46, clay);
  const rightWallMat = useSurfaceMaterial(room.walls, D, H, clay);
  const t = 0.1;
  const structure = clay ? "#cfcfcd" : "#1f1f1f";
  const trim = clay ? "#dededc" : "#f4f3f0";

  // Window on the wet wall, between the shower and the front of the room
  const win = { z: D * 0.12, y: 1.4, w: 0.7, h: 0.8 };

  return (
    <group>
      {/* floor finish sits just above the structural slab */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} receiveShadow material={floorMat}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh position={[0, -0.08, 0]} receiveShadow>
        <boxGeometry args={[W + t * 2, 0.15, D + t * 2]} />
        <meshStandardMaterial color={clay ? "#bdbdbb" : "#151515"} roughness={1} />
      </mesh>

      {/* back wall */}
      <mesh position={[0, H / 2, -D / 2 - t / 2 - 0.004]} castShadow receiveShadow>
        <boxGeometry args={[W + t * 2, H, t]} />
        <meshStandardMaterial color={structure} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2]} receiveShadow material={bath || kitchen ? wallMat : backAccentMat}>
        <planeGeometry args={[W, H]} />
      </mesh>
      {kitchen && (
        <mesh position={[0, 0.91 + 0.23, -D / 2 + 0.002]} receiveShadow material={splashMat}>
          <planeGeometry args={[W, 0.46]} />
        </mesh>
      )}
      {/* baseboard */}
      <mesh position={[0, 0.045, -D / 2 + 0.008]} castShadow receiveShadow>
        <boxGeometry args={[W, 0.09, 0.016]} />
        <meshStandardMaterial color={trim} roughness={0.5} />
      </mesh>
      {/* wall cap (cut edge) */}
      <mesh position={[0, H + 0.01, -D / 2 - t / 2]}>
        <boxGeometry args={[W + t * 2, 0.02, t + 0.01]} />
        <meshStandardMaterial color={clay ? "#bdbdbb" : "#0e0e0e"} />
      </mesh>

      {/* right wall (wet wall / accent) */}
      <mesh position={[W / 2 + t / 2 + 0.004, H / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[t, H, D + t * 2]} />
        <meshStandardMaterial color={structure} />
      </mesh>
      <mesh position={[W / 2, H / 2, 0]} rotation-y={-Math.PI / 2} receiveShadow material={bath ? accentMat : rightWallMat}>
        <planeGeometry args={[D, H]} />
      </mesh>
      <mesh position={[W / 2 + t / 2, H + 0.01, 0]}>
        <boxGeometry args={[t + 0.01, 0.02, D + t * 2]} />
        <meshStandardMaterial color={clay ? "#bdbdbb" : "#0e0e0e"} />
      </mesh>

      {/* window: frame, sill and daylight glass */}
      <group position={[W / 2 - 0.006, win.y + win.h / 2, win.z]} rotation-y={-Math.PI / 2}>
        <mesh position={[0, 0, -0.002]}>
          <planeGeometry args={[win.w, win.h]} />
          <meshStandardMaterial color={clay ? "#f6f6f4" : "#eef4f8"} emissive={clay ? "#ffffff" : "#e8f1f7"} emissiveIntensity={clay ? 0.35 : 1.1} toneMapped={false} />
        </mesh>
        {[
          [0, win.h / 2, win.w + 0.06, 0.04],
          [0, -win.h / 2, win.w + 0.06, 0.04],
          [-win.w / 2, 0, 0.04, win.h],
          [win.w / 2, 0, 0.04, win.h],
          [0, 0, 0.025, win.h],
        ].map(([x, y, w, h], i) => (
          <mesh key={i} position={[x, y, 0.012]} castShadow>
            <boxGeometry args={[w, h, 0.03]} />
            <meshStandardMaterial color={trim} roughness={0.45} />
          </mesh>
        ))}
        <mesh position={[0, -win.h / 2 - 0.025, 0.04]} castShadow receiveShadow>
          <boxGeometry args={[win.w + 0.12, 0.025, 0.09]} />
          <meshStandardMaterial color={clay ? "#e2e2e0" : "#f2f1ee"} roughness={0.25} />
        </mesh>
      </group>
      {enclosed && (
        <>
          {/* left and front walls, plus a ceiling, for eye-level interior shots */}
          <mesh position={[-W / 2, H / 2, 0]} rotation-y={Math.PI / 2} receiveShadow material={rightWallMat}>
            <planeGeometry args={[D, H]} />
          </mesh>
          <mesh position={[-W / 2 + 0.008, 0.045, 0]} rotation-y={Math.PI / 2} receiveShadow>
            <boxGeometry args={[D, 0.09, 0.016]} />
            <meshStandardMaterial color={trim} roughness={0.5} />
          </mesh>
          <mesh position={[0, H / 2, D / 2]} rotation-y={Math.PI} receiveShadow material={wallMat}>
            <planeGeometry args={[W, H]} />
          </mesh>
          <mesh position={[0, H, 0]} rotation-x={Math.PI / 2} receiveShadow>
            <planeGeometry args={[W, D]} />
            <meshStandardMaterial color={clay ? "#e4e4e2" : "#f5f4f1"} emissive={clay ? "#000000" : "#f3efe8"} emissiveIntensity={0.42} roughness={0.95} side={THREE.DoubleSide} />
          </mesh>
          {!clay &&
            [-0.25, 0.25].flatMap((fx) =>
              [-0.25, 0.25].map((fz) => (
                <group key={`${fx}${fz}`} position={[W * fx, H - 0.004, D * fz]}>
                  <mesh rotation-x={Math.PI / 2}>
                    <circleGeometry args={[0.06, 24]} />
                    <meshStandardMaterial color="#fff6e8" emissive="#fff1dc" emissiveIntensity={2.2} toneMapped={false} />
                  </mesh>
                  <pointLight position={[0, -0.7, 0]} intensity={1.1} distance={5} decay={2} color="#ffe8c8" />
                </group>
              )),
            )}
        </>
      )}
      {!clay && (
        <spotLight
          position={[W / 2 + 1.8, win.y + 1.4, win.z]}
          target-position={[0, 0, win.z]}
          angle={0.5}
          penumbra={0.8}
          intensity={10}
          distance={9}
          color="#f3f7ff"
        />
      )}
    </group>
  );
}
