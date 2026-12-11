import { useEffect, useRef, useState, type Ref } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, Lightformer } from "@react-three/drei";
import {
  CanvasTexture,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  SRGBColorSpace,
} from "three";

/**
 * The real-time WebGL stage. A frosted, softly lit ring and two glass crystals
 * (hexagonal octahedra) float on a transparent canvas behind the whole page.
 * Every transform is a function of scroll progress, so scrolling backwards
 * plays the motion backwards, plus a small springy pointer parallax on the
 * camera. Materials are physically based glass (transmission + clearcoat);
 * reflections come from a lightweight environment plus two direct lights.
 *
 * This component is only ever mounted by `SceneStage`, on the client, once a
 * WebGL context and a capable device are confirmed. Any failure bubbles to the
 * boundary in `SceneStage`, which restores the procedural CSS scene.
 */

const damp = MathUtils.damp;
/** Angles (radians) of the three lime nodes around the ring. */
const NODES = [0.6, 2.45, 4.35];

function useScrollProgress() {
  const ref = useRef(0);
  useEffect(() => {
    const read = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      ref.current = Math.min(1, Math.max(0, window.scrollY / max));
    };
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read, { passive: true });
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);
  return ref;
}

function usePointer() {
  const ref = useRef({ x: 0, y: 0 });
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const on = (e: PointerEvent) => {
      ref.current.x = e.clientX / window.innerWidth - 0.5;
      ref.current.y = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", on, { passive: true });
    return () => window.removeEventListener("pointermove", on);
  }, []);
  return ref;
}

function usePageVisible() {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const on = () => setVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  return visible;
}

/** Frosted, softly lit ice-blue material shared by the ring and crystals.
 *  No screen-space transmission: that pass rendered black on the transparent
 *  canvas and cost several extra renders per frame. */
function Frost({ color, opacity, matRef }: { color: string; opacity: number; matRef?: Ref<MeshPhysicalMaterial> }) {
  return (
    <meshPhysicalMaterial
      ref={matRef}
      color={color}
      roughness={0.32}
      metalness={0}
      clearcoat={1}
      clearcoatRoughness={0.18}
      envMapIntensity={1.15}
      transparent
      opacity={opacity}
      depthWrite={false}
    />
  );
}

function Scene({ quality }: { quality: "high" | "low" }) {
  const progress = useScrollProgress();
  const pointer = usePointer();
  const world = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const cA = useRef<Group>(null);
  const cB = useRef<Group>(null);
  const ringMat = useRef<MeshPhysicalMaterial>(null);
  const { camera, size } = useThree();
  const low = quality === "low";
  const narrow = size.width < 760;

  useFrame((state, deltaRaw) => {
    const d = Math.min(deltaRaw, 0.1);
    const p = progress.current;
    const mx = pointer.current.x;
    const my = pointer.current.y;
    const t = state.clock.elapsedTime;
    // 0 at the hero, 1 once the story has started: the object steps back so text stays legible.
    const settle = MathUtils.smoothstep(p, 0.02, 0.16);

    const w = world.current;
    if (w) {
      w.rotation.y = damp(w.rotation.y, p * Math.PI * 1.2 + mx * 0.5, 3.2, d);
      w.rotation.x = damp(w.rotation.x, 0.18 + my * 0.3 + Math.sin(t * 0.3) * 0.04, 3.2, d);
      const baseX = narrow ? 0 : -1.35;
      w.position.x = damp(w.position.x, baseX - settle * (narrow ? 0 : 0.6), 2.6, d);
      w.position.y = damp(w.position.y, (narrow ? 0.9 : 0) + Math.sin(t * 0.5) * 0.04, 2.6, d);
      w.position.z = damp(w.position.z, -settle * 1.6, 2.6, d);
    }
    if (ring.current) {
      ring.current.rotation.z = p * Math.PI * 2.4 + t * 0.12;
      const s = (narrow ? 0.62 : 0.8) * (1 - settle * 0.12 + Math.sin(p * Math.PI) * 0.06);
      ring.current.scale.setScalar(damp(ring.current.scale.x || 1, s, 3.5, d));
    }
    if (ringMat.current) ringMat.current.opacity = damp(ringMat.current.opacity, (narrow ? 0.5 : 0.88) - settle * (narrow ? 0.2 : 0.4), 3, d);
    if (halo.current) {
      const m = halo.current.material as MeshBasicMaterial;
      m.opacity = damp(m.opacity, 0.55 - settle * 0.3 + Math.sin(t * 0.8) * 0.05, 3, d);
      halo.current.lookAt(camera.position);
    }
    if (cA.current) {
      cA.current.position.y = damp(cA.current.position.y, 1.3 + Math.sin(p * Math.PI) * 0.9, 3, d);
      cA.current.rotation.y += d * 0.35;
    }
    if (cB.current) {
      cB.current.position.y = damp(cB.current.position.y, -1.3 - Math.sin(p * Math.PI) * 0.9, 3, d);
      cB.current.rotation.y -= d * 0.28;
    }
    camera.position.x = damp(camera.position.x, mx * 0.35, 2.6, d);
    camera.position.y = damp(camera.position.y, -my * 0.25, 2.6, d);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[4, 6, 5]} intensity={1.6} />
      <directionalLight position={[-5, -2, -4]} intensity={0.9} color="#a9d8ff" />
      <pointLight position={[0, 0, 1.2]} intensity={4} distance={4} color="#c7ff32" />
      {/* Local studio lighting — no network HDR download. */}
      <Environment resolution={low ? 64 : 128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 4, 3]} scale={[8, 2, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#cfe8ff" position={[-5, 0, 2]} scale={[2, 6, 1]} />
        <Lightformer form="ring" intensity={1.6} color="#e8ffd0" position={[4, -1, 3]} scale={2} />
        <Lightformer form="rect" intensity={0.8} color="#e4dcff" position={[0, -4, -3]} scale={[8, 2, 1]} />
      </Environment>

      <group ref={world}>
        <Float speed={1} rotationIntensity={0.2} floatIntensity={0.4}>
          <mesh ref={halo} position={[0, 0, -0.6]}>
            <circleGeometry args={[2.6, 48]} />
            <meshBasicMaterial map={haloTexture()} transparent opacity={0.5} depthWrite={false} toneMapped={false} />
          </mesh>
          <group ref={ring}>
            <mesh>
              <torusGeometry args={[1.5, 0.36, low ? 24 : 48, low ? 96 : 160]} />
              <Frost color="#e6f1ff" opacity={0.88} matRef={ringMat} />
            </mesh>
            <mesh>
              <torusGeometry args={[1.5, 0.012, 8, low ? 96 : 200]} />
              <meshBasicMaterial color="#c7ff32" toneMapped={false} transparent opacity={0.9} />
            </mesh>
            {NODES.map((a, i) => (
              <mesh key={i} position={[Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0.3]}>
                <sphereGeometry args={[0.085, 16, 16]} />
                <meshBasicMaterial color="#c7ff32" toneMapped={false} />
              </mesh>
            ))}
          </group>

          <group ref={cA} position={[0, 1.3, 0.4]}>
            <mesh rotation={[0.3, 0.4, 0]}>
              <octahedronGeometry args={[0.5, 0]} />
              <Frost color="#d6e8ff" opacity={0.85} />
            </mesh>
          </group>
          <group ref={cB} position={[0.4, -1.3, -0.3]}>
            <mesh rotation={[0.2, -0.3, 0.1]}>
              <octahedronGeometry args={[0.36, 0]} />
              <Frost color="#e9e0ff" opacity={0.85} />
            </mesh>
          </group>
        </Float>
      </group>
    </>
  );
}

let haloTex: CanvasTexture | null = null;
/** Soft radial glow drawn once on a small canvas. */
function haloTexture() {
  if (haloTex) return haloTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(220,240,255,0.9)");
  grd.addColorStop(0.45, "rgba(199,255,50,0.18)");
  grd.addColorStop(1, "rgba(220,240,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  haloTex = new CanvasTexture(c);
  haloTex.colorSpace = SRGBColorSpace;
  return haloTex;
}

export function WebglScene({ quality }: { quality: "high" | "low" }) {
  const visible = usePageVisible();
  return (
    <div className="wm-scene-layer wm-scene-webgl" aria-hidden>
      <div className="wm-scene-stage">
        <Canvas
          style={{ width: "100%", height: "100%", display: "block" }}
          frameloop={visible ? "always" : "never"}
          dpr={[1, quality === "low" ? 1.25 : 1.5]}
          gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
          camera={{ position: [0, 0, 6], fov: 38 }}
          onCreated={({ gl }) => gl.setClearAlpha(0)}
        >
          <Scene quality={quality} />
        </Canvas>
      </div>
    </div>
  );
}
