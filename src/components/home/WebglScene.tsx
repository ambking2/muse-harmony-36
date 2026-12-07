import { Suspense, useEffect, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Float, MeshTransmissionMaterial } from "@react-three/drei";
import { Group, MathUtils } from "three";

/**
 * The real-time WebGL stage. A translucent glass ring and two glass crystals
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

function Scene({ quality }: { quality: "high" | "low" }) {
  const progress = useScrollProgress();
  const pointer = usePointer();
  const world = useRef<Group>(null);
  const ring = useRef<Group>(null);
  const cA = useRef<Group>(null);
  const cB = useRef<Group>(null);
  const { camera } = useThree();
  const low = quality === "low";

  useFrame((state, deltaRaw) => {
    const d = Math.min(deltaRaw, 0.1);
    const p = progress.current;
    const mx = pointer.current.x;
    const my = pointer.current.y;
    const t = state.clock.elapsedTime;

    const w = world.current;
    if (w) {
      w.rotation.y = damp(w.rotation.y, p * Math.PI * 1.5 + mx * 0.6, 4, d);
      w.rotation.x = damp(w.rotation.x, 0.15 + my * 0.35 + Math.sin(t * 0.3) * 0.05, 4, d);
      // Drifts in from the left (hero) toward centre as the story advances.
      w.position.x = damp(w.position.x, -1.25 + p * 1.25, 3, d);
      w.position.y = damp(w.position.y, p * 0.5 + Math.sin(t * 0.5) * 0.04, 3, d);
    }
    if (ring.current) {
      ring.current.rotation.z = p * Math.PI * 4 + t * 0.15;
      const s = 1 + Math.sin(p * Math.PI) * 0.12;
      ring.current.scale.setScalar(damp(ring.current.scale.x || 1, s, 4, d));
    }
    if (cA.current) {
      cA.current.position.y = damp(cA.current.position.y, 0.2 + Math.sin(p * Math.PI) * 1.5, 4, d);
      cA.current.rotation.y += d * 0.4;
    }
    if (cB.current) {
      cB.current.position.y = damp(cB.current.position.y, -0.2 - Math.sin(p * Math.PI) * 1.5, 4, d);
      cB.current.rotation.y -= d * 0.3;
    }
    camera.position.z = damp(camera.position.z, 6 - p * 0.8, 3, d);
    camera.position.x = damp(camera.position.x, mx * 0.4, 3, d);
    camera.position.y = damp(camera.position.y, -my * 0.3, 3, d);
    camera.lookAt(0, 0, 0);
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[4, 6, 5]} intensity={2.2} />
      <directionalLight position={[-5, -2, -4]} intensity={0.8} color="#9fd4ff" />
      <Suspense fallback={null}>
        <Environment preset="city" />
      </Suspense>

      <group ref={world}>
        <Float speed={1.1} rotationIntensity={0.25} floatIntensity={0.5}>
          <group ref={ring}>
            <mesh>
              <torusGeometry args={[1.5, 0.42, low ? 14 : 40, low ? 60 : 180]} />
              <MeshTransmissionMaterial
                samples={low ? 2 : 6}
                resolution={low ? 256 : 512}
                thickness={0.9}
                roughness={0.08}
                transmission={1}
                ior={1.32}
                chromaticAberration={0.28}
                anisotropy={0.2}
                distortion={0.2}
                distortionScale={0.3}
                temporalDistortion={0.08}
                color="#dcecff"
              />
            </mesh>
            {NODES.map((a, i) => (
              <mesh key={i} position={[Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0]}>
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial
                  color="#c7ff32"
                  emissive="#c7ff32"
                  emissiveIntensity={2.4}
                  toneMapped={false}
                />
              </mesh>
            ))}
          </group>

          <group ref={cA} position={[0, 1.4, 0.4]}>
            <mesh rotation={[0.3, 0.4, 0]}>
              <octahedronGeometry args={[0.6, 0]} />
              <meshPhysicalMaterial
                color="#cfe3ff"
                transmission={0.92}
                thickness={0.6}
                roughness={0.12}
                ior={1.3}
                metalness={0}
                clearcoat={1}
                clearcoatRoughness={0.12}
                transparent
                opacity={0.92}
              />
            </mesh>
          </group>

          <group ref={cB} position={[0.4, -1.4, -0.3]}>
            <mesh rotation={[0.2, -0.3, 0.1]}>
              <octahedronGeometry args={[0.42, 0]} />
              <meshPhysicalMaterial
                color="#e7dcff"
                transmission={0.9}
                thickness={0.5}
                roughness={0.14}
                ior={1.3}
                metalness={0}
                clearcoat={1}
                clearcoatRoughness={0.12}
                transparent
                opacity={0.9}
              />
            </mesh>
          </group>
        </Float>
      </group>
    </>
  );
}

export function WebglScene({ quality }: { quality: "high" | "low" }) {
  return (
    <div className="wm-scene-layer" aria-hidden>
      <div className="wm-scene-stage">
        <Canvas
          style={{ width: "100%", height: "100%", display: "block" }}
          frameloop="always"
          dpr={[1, quality === "low" ? 1.2 : 1.75]}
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
