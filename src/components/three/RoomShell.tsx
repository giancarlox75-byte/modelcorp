"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { RoomSpec, SurfaceSpec } from "@/lib/design/types";
import { surfaceTexture } from "./textures";

function useSurfaceMaterial(spec: SurfaceSpec, wMeters: number, hMeters: number, clay: boolean) {
  return useMemo(() => {
    if (clay) {
      return new THREE.MeshStandardMaterial({ color: "#d8d8d6", roughness: 0.92 });
    }
    const t = surfaceTexture(spec.material, spec.color, spec.tileSize);
    const map = t.map.clone();
    map.needsUpdate = true;
    map.repeat.set(wMeters / t.repeatMeters, hMeters / t.repeatMeters);
    return new THREE.MeshStandardMaterial({ map, roughness: t.roughness, metalness: 0 });
  }, [spec.material, spec.color, spec.tileSize, wMeters, hMeters, clay]);
}

/**
 * Room shell: floor + back wall + right (wet) wall. The two walls facing the
 * camera are cut away, dollhouse-style, so the room reads from any orbit angle.
 */
export function RoomShell({ room, clay = false }: { room: RoomSpec; clay?: boolean }) {
  const { width: W, depth: D, height: H } = room;
  const floorMat = useSurfaceMaterial(room.floor, W, D, clay);
  const wallMat = useSurfaceMaterial(room.walls, W, H, clay);
  const accent = room.accentWall ?? room.walls;
  const accentMat = useSurfaceMaterial(accent, D, H, clay);
  const t = 0.08;

  return (
    <group>
      {/* floor slab */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow material={floorMat}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh position={[0, -0.06, 0]} receiveShadow>
        <boxGeometry args={[W + t * 2, 0.12, D + t * 2]} />
        <meshStandardMaterial color={clay ? "#bdbdbb" : "#1c1c1c"} roughness={1} />
      </mesh>

      {/* back wall */}
      <mesh position={[0, H / 2, -D / 2 - t / 2]} receiveShadow castShadow>
        <boxGeometry args={[W + t * 2, H, t]} />
        <meshStandardMaterial color={clay ? "#cfcfcd" : "#2a2a2a"} />
      </mesh>
      <mesh position={[0, H / 2, -D / 2 + 0.001]} receiveShadow material={wallMat}>
        <planeGeometry args={[W, H]} />
      </mesh>

      {/* right wall (wet wall / accent) */}
      <mesh position={[W / 2 + t / 2, H / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[t, H, D + t * 2]} />
        <meshStandardMaterial color={clay ? "#cfcfcd" : "#2a2a2a"} />
      </mesh>
      <mesh position={[W / 2 - 0.001, H / 2, 0]} rotation-y={-Math.PI / 2} receiveShadow material={accentMat}>
        <planeGeometry args={[D, H]} />
      </mesh>
    </group>
  );
}
