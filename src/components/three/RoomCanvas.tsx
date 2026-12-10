"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, SoftShadows } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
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
  /**
   * Drag-to-move. Called with the pointer's point on the floor plane (meters,
   * already offset so the object doesn't jump). The caller applies room bounds
   * and wall locks, so the canvas stays generic.
   */
  onMove?: (id: string, x: number, z: number) => void;
  /** Fired once when a drag ends (for undo history). */
  onMoveEnd?: (id: string) => void;
  /** Animate the camera to a preset; change `key` to trigger. */
  view?: { key: number; position: [number, number, number]; target: [number, number, number] };
  /**
   * "standard": ambient occlusion at half resolution (interactive use).
   * "photo": full-resolution AO, glow on lamps and a light vignette, for
   * still images. "fast": no post-processing.
   */
  quality?: "fast" | "standard" | "photo";
  /** Close the room (all four walls and a ceiling) for eye-level interior shots. */
  enclosed?: boolean;
  /** Vertical field of view in degrees. */
  fov?: number;
  /** Orbit target / look-at point. */
  target?: [number, number, number];
  /** Device-pixel-ratio range. Lower the top end on busy pages. */
  dpr?: [number, number];
}

function Effects({ quality, clay }: { quality: "standard" | "photo"; clay: boolean }) {
  const photo = quality === "photo";
  return (
    <EffectComposer multisampling={photo ? 8 : 4} enableNormalPass={false}>
      <N8AO aoRadius={photo ? 0.7 : 0.55} distanceFalloff={1} intensity={clay ? 3 : photo ? 3.2 : 2.6} quality={photo ? "ultra" : "medium"} halfRes={!photo} color="black" />
      <>{photo && !clay ? <Bloom mipmapBlur luminanceThreshold={0.92} intensity={0.35} radius={0.6} /> : null}</>
      <>{photo ? <Vignette offset={0.32} darkness={0.42} /> : null}</>
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}

/** Eases the camera and orbit target to a requested preset. */
function CameraRig({ view }: { view?: RoomCanvasProps["view"] }) {
  const { camera, controls, invalidate } = useThree();
  const goal = useRef<{ p: THREE.Vector3; t: THREE.Vector3 } | null>(null);
  useEffect(() => {
    if (view) {
      goal.current = { p: new THREE.Vector3(...view.position), t: new THREE.Vector3(...view.target) };
      invalidate();
    }
  }, [view, invalidate]);
  useFrame((_, dt) => {
    const g = goal.current;
    const ctl = controls as unknown as { target: THREE.Vector3; update: () => void } | null;
    if (!g || !ctl) return;
    const k = 1 - Math.pow(0.0015, dt);
    camera.position.lerp(g.p, k);
    ctl.target.lerp(g.t, k);
    ctl.update();
    if (camera.position.distanceTo(g.p) < 0.01 && ctl.target.distanceTo(g.t) < 0.01) goal.current = null;
    else invalidate();
  });
  return null;
}

function SelectionBox({ obj, color = "#ffffff", dashed = false }: { obj: SceneObject; color?: string; dashed?: boolean }) {
  const [w, h, d] = obj.size;
  const pad = 0.04;
  return (
    <lineSegments position={[0, h / 2, 0]}>
      <edgesGeometry args={[new THREE.BoxGeometry(w + pad, h + pad, d + pad)]} />
      <lineBasicMaterial color={color} transparent opacity={dashed ? 0.35 : 0.9} depthTest={false} />
    </lineSegments>
  );
}

/** Aim the camera at the target; OrbitControls doesn't update while disabled. */
function AimCamera({ target }: { target: [number, number, number] }) {
  const { camera } = useThree();
  const [x, y, z] = target;
  useEffect(() => {
    camera.lookAt(x, y, z);
  }, [camera, x, y, z]);
  return null;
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

/**
 * Whether the element is on screen and the tab is visible. The canvas stops
 * rendering entirely otherwise, so scrolling past it costs nothing.
 */
function useOnScreen<T extends Element>() {
  const ref = useRef<T>(null);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let inView = true;
    const update = () => setOnScreen(inView && document.visibilityState === "visible");
    const io = new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      update();
    }, { rootMargin: "100px" });
    io.observe(el);
    document.addEventListener("visibilitychange", update);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return [ref, onScreen] as const;
}

interface DragState {
  id: string;
  dx: number;
  dz: number;
}

/** Tracks a drag on the floor plane with window listeners; orbit is paused meanwhile. */
function useFloorDrag(onMove?: RoomCanvasProps["onMove"], onMoveEnd?: RoomCanvasProps["onMoveEnd"]) {
  const { camera, gl, controls } = useThree();
  const [drag, setDrag] = useState<DragState | null>(null);
  const plane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const ray = useRef(new THREE.Raycaster());

  const floorPoint = (clientX: number, clientY: number) => {
    const r = gl.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.current.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    return ray.current.ray.intersectPlane(plane.current, hit) ? hit : null;
  };

  useEffect(() => {
    if (!drag) return;
    const ctl = controls as unknown as { enabled: boolean } | null;
    if (ctl) ctl.enabled = false;
    document.body.style.cursor = "grabbing";
    const move = (e: PointerEvent) => {
      const p = floorPoint(e.clientX, e.clientY);
      if (p) onMove?.(drag.id, p.x + drag.dx, p.z + drag.dz);
    };
    const up = () => {
      onMoveEnd?.(drag.id);
      setDrag(null);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up, { once: true });
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      if (ctl) ctl.enabled = true;
      document.body.style.cursor = "";
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag]);

  const start = (obj: SceneObject, clientX: number, clientY: number) => {
    const p = floorPoint(clientX, clientY);
    if (!p) return;
    setDrag({ id: obj.id, dx: obj.position[0] - p.x, dz: obj.position[2] - p.z });
  };
  return { drag, start };
}

function SceneContents({ scene, clay, selectedId, hoveredId, onSelect, onHover, onMove, onMoveEnd, enclosed }: RoomCanvasProps) {
  const { drag, start } = useFloorDrag(onMove, onMoveEnd);
  return (
    <group>
      <RoomShell room={scene.room} clay={clay} enclosed={enclosed} />
      {scene.objects.map((obj) => (
        <group
          key={obj.id}
          position={obj.position}
          rotation-y={obj.rotationY}
          onPointerDown={
            onMove
              ? (e) => {
                  if (e.button !== 0) return;
                  e.stopPropagation();
                  onSelect?.(obj.id);
                  start(obj, e.nativeEvent.clientX, e.nativeEvent.clientY);
                }
              : undefined
          }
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
                  if (!drag) document.body.style.cursor = onMove ? "grab" : "pointer";
                }
              : undefined
          }
          onPointerOut={
            onHover
              ? () => {
                  onHover(null);
                  if (!drag) document.body.style.cursor = "";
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
  const { clay = false, autoRotate = false, interactive = true, allowZoom = true, className, camera = [-3.6, 3.1, 4.4], onSelect, quality = "standard", enclosed = false, fov = 36, target = [0, 0.9, 0] } = props;
  const { width, depth } = props.scene.room;
  const [box, onScreen] = useOnScreen<HTMLDivElement>();
  // Render on demand: a frame only when something changes (camera, scene,
  // pointer). Auto-rotate needs a continuous loop. Off screen: nothing.
  const frameloop = !onScreen ? "never" : autoRotate ? "always" : "demand";
  return (
    <div ref={box} className={className}>
      <Canvas
        shadows
        frameloop={frameloop}
        dpr={props.dpr ?? [1, 2]}
        camera={{ position: camera, fov, near: 0.05, far: 60 }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: clay ? 1.05 : 0.95 }}
        onPointerMissed={() => onSelect?.(null)}
      >
        <AdaptiveFov base={fov} />
        <AimCamera target={target} />
        <CameraRig view={props.view} />
        {quality !== "fast" && <SoftShadows size={18} focus={0.6} samples={quality === "photo" ? 20 : 10} />}
        <Suspense fallback={null}>
          <ambientLight intensity={clay ? 0.55 : 0.3} />
          <directionalLight
            position={[-4, 6, 5]}
            intensity={clay ? 1.6 : 1.3}
            color={clay ? "#ffffff" : "#fff3e2"}
            castShadow
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.0004}
            shadow-normalBias={0.025}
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
          <SceneContents {...props} clay={clay} enclosed={enclosed} />
          {!enclosed && <ContactShadows position={[0, 0.006, 0]} scale={Math.max(width, depth) * 1.6} blur={2.4} opacity={0.45} far={2.5} resolution={512} />}
          {quality !== "fast" && <Effects quality={quality} clay={clay} />}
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
          minPolarAngle={0.001}
          maxPolarAngle={Math.PI / 2.08}
          minAzimuthAngle={-Math.PI * 0.62}
          maxAzimuthAngle={Math.PI * 0.05}
          target={target}
        />
      </Canvas>
    </div>
  );
}

export default RoomCanvas;
