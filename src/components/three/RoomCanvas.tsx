"use client";

import { Suspense, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { DesignScene, SceneObject } from "@/lib/design/types";
import { RoomShell } from "./RoomShell";
import { Fixture } from "./Fixtures";

export interface RoomCanvasProps {
  scene: DesignScene;
  clay?: boolean;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelect?: (id: string | null) => void;
  onHover?: (id: string | null) => void;
  autoRotate?: boolean;
  interactive?: boolean;
  className?: string;
  /** Initial camera position. */
  camera?: [number, number, number];
  /** Wheel/pinch zoom. Disable on scrolling pages so the page still scrolls. */
  allowZoom?: boolean;
}

function SelectionBox({ obj, color = "#ffffff", dashed = false }: { obj: SceneObject; color?: string; dashed?: boolean }) {
  const [w, h, d] = obj.size;
  const pad = 0.04;
  const ref = useRef<THREE.LineSegments>(null);
  useFrame(({ clock }) => {
    if (ref.current && !dashed) {
      (ref.current.material as THREE.LineBasicMaterial).opacity = 0.65 + Math.sin(clock.elapsedTime * 4) * 0.3;
    }
  });
  return (
    <lineSegments ref={ref} position={[0, h / 2, 0]}>
      <edgesGeometry args={[new THREE.BoxGeometry(w + pad, h + pad, d + pad)]} />
      <lineBasicMaterial color={color} transparent opacity={dashed ? 0.35 : 0.9} depthTest={false} />
    </lineSegments>
  );
}

/** Widen the field of view on portrait screens so the whole room stays in frame. */
function AdaptiveFov({ base = 36 }: { base?: number }) {
  const { camera, size } = useThree();
  const aspect = size.width / Math.max(1, size.height);
  const cam = camera as THREE.PerspectiveCamera;
  const target = aspect < 1.2 ? Math.min(70, base * (1.2 / aspect) * 0.85) : base;
  if (Math.abs(cam.fov - target) > 0.1) {
    cam.fov = target;
    cam.updateProjectionMatrix();
  }
  return null;
}

function SceneContents({ scene, clay, selectedId, hoveredId, onSelect, onHover }: RoomCanvasProps) {
  return (
    <group>
      <RoomShell room={scene.room} clay={clay} />
      {scene.objects.map((obj) => (
        <group
          key={obj.id}
          position={obj.position}
          rotation-y={obj.rotationY}
          onClick={
            onSelect
              ? (e) => {
                  e.stopPropagation();
                  onSelect(obj.id);
                }
              : undefined
          }
          onPointerOver={
            onHover
              ? (e) => {
                  e.stopPropagation();
                  onHover(obj.id);
                  document.body.style.cursor = "pointer";
                }
              : undefined
          }
          onPointerOut={
            onHover
              ? () => {
                  onHover(null);
                  document.body.style.cursor = "";
                }
              : undefined
          }
        >
          <Fixture obj={obj} clay={clay} />
          {selectedId === obj.id && <SelectionBox obj={obj} />}
          {hoveredId === obj.id && selectedId !== obj.id && <SelectionBox obj={obj} dashed />}
        </group>
      ))}
    </group>
  );
}

export function RoomCanvas(props: RoomCanvasProps) {
  const { clay = false, autoRotate = false, interactive = true, allowZoom = true, className, camera = [-3.6, 3.1, 4.4], onSelect } = props;
  const { width, depth } = props.scene.room;
  return (
    <div className={className}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: camera, fov: 36, near: 0.1, far: 60 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: clay ? 1.05 : 0.95 }}
        onPointerMissed={() => onSelect?.(null)}
      >
        <AdaptiveFov />
        <Suspense fallback={null}>
          <ambientLight intensity={clay ? 0.55 : 0.3} />
          <directionalLight
            position={[-4, 6, 5]}
            intensity={clay ? 1.6 : 1.3}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-camera-left={-4}
            shadow-camera-right={4}
            shadow-camera-top={4}
            shadow-camera-bottom={-4}
          />
          {/* Studio environment built locally from light panels (no network HDRs) */}
          <Environment resolution={256} frames={1}>
            <Lightformer intensity={2} position={[0, 5, -2]} scale={[10, 2, 1]} />
            <Lightformer intensity={1.2} position={[-5, 2, 1]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer intensity={0.8} position={[5, 2, 2]} rotation-y={-Math.PI / 2} scale={[6, 3, 1]} />
            <Lightformer intensity={0.5} position={[0, 1, 6]} rotation-y={Math.PI} scale={[10, 4, 1]} />
          </Environment>
          <SceneContents {...props} clay={clay} />
          <ContactShadows position={[0, 0.002, 0]} scale={Math.max(width, depth) * 1.6} blur={2.4} opacity={0.45} far={2.5} resolution={512} />
        </Suspense>
        <OrbitControls
          makeDefault
          enabled={interactive}
          enablePan={interactive && allowZoom}
          enableZoom={allowZoom}
          autoRotate={autoRotate}
          autoRotateSpeed={0.5}
          enableDamping
          dampingFactor={0.08}
          minDistance={1.5}
          maxDistance={11}
          minPolarAngle={0.15}
          maxPolarAngle={Math.PI / 2.08}
          minAzimuthAngle={-Math.PI * 0.62}
          maxAzimuthAngle={Math.PI * 0.05}
          target={[0, 0.9, 0]}
        />
      </Canvas>
    </div>
  );
}

export default RoomCanvas;
