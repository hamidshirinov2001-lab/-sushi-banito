'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import type { VisualKind } from '@/lib/types';
import { createPiece } from './sushi';
import { CinematicLights } from './CinematicLights';
import { getQuality, renderSettings } from './quality';
import { noShaderChecks } from './utils';

/**
 * One model on a slate pedestal; swaps with a turn-and-scale transition, and turns by a third when asked.
 * Frames are drawn only while one of these transitions runs (on-demand rendering).
 */
function Model({ kind, spin, onSwap }: { kind: VisualKind; spin: number; onSwap?: () => void }) {
  const invalidate = useThree((s) => s.invalidate);
  const turn = useRef(0);
  const [shown, setShown] = useState(kind);
  const ref = useRef<THREE.Group>(null);
  const phase = useRef<'in' | 'out' | 'idle'>('in');
  const t = useRef(0);
  const obj = useMemo(() => {
    const o = createPiece(shown);
    // rolls stand on their side to show the cut face towards the camera
    if (o.userData.isRoll) o.rotation.x = 1.05;
    return o;
  }, [shown]);
  const scale = obj.userData.isRoll ? 1.85 : shown === 'tempura-shrimp' ? 1.5 : 1.35;

  useEffect(() => {
    if (kind !== shown) {
      phase.current = 'out';
      t.current = 0;
    }
    invalidate();
  }, [kind, shown, invalidate]);
  useEffect(() => {
    invalidate();
  }, [spin, invalidate]);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    t.current = Math.min(1, t.current + dt * 2.4);
    const e = 1 - Math.pow(1 - t.current, 3);
    if (phase.current === 'out') {
      g.scale.setScalar(scale * (1 - e));
      g.rotation.y += dt * 6;
      if (t.current >= 1) {
        setShown(kind);
        phase.current = 'in';
        t.current = 0;
        onSwap?.();
      }
    } else if (phase.current === 'in') {
      g.scale.setScalar(scale * e);
      g.rotation.y += dt * 4 * (1 - e);
      if (t.current >= 1) phase.current = 'idle';
    }
    g.position.y = obj.userData.isRoll ? 0.62 : 0.05;
    // ease toward the requested turn
    // the turn button steps through three-quarter views, so the cut face always stays readable
    const goal = [0, 0.75, -0.75][((spin % 3) + 3) % 3];
    turn.current = THREE.MathUtils.lerp(turn.current, goal, 0.12);
    g.rotation.z = 0;
    if (phase.current === 'idle') g.rotation.y = turn.current;
    if (phase.current !== 'idle' || Math.abs(goal - turn.current) > 0.002) invalidate();
  });

  return (
    <group ref={ref} scale={0}>
      <primitive object={obj} />
    </group>
  );
}

function Pedestal() {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#1b1a19', roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35 }), []);
  const rim = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c9a35b', metalness: 0.8, roughness: 0.3 }), []);
  return (
    <group position={[0, -0.32, 0]}>
      <mesh material={mat} receiveShadow castShadow>
        <cylinderGeometry args={[1.7, 1.8, 0.3, 96]} />
      </mesh>
      <mesh material={rim} position={[0, 0.151, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.66, 1.7, 96]} />
      </mesh>
    </group>
  );
}

/** Re-draws once on zoom changes and when the section scrolls back into view. */
function Kick({ dep }: { dep: unknown }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    invalidate();
  }, [dep, invalidate]);
  return null;
}

export default function ShowcaseScene({ kind, active, zoom, spin = 0, interactive }: { kind: VisualKind; active: boolean; zoom: number; spin?: number; interactive: boolean }) {
  const q = getQuality();
  const T = renderSettings(q);
  const controls = useRef<OrbitImpl>(null);

  // zoom buttons move the camera along its view direction
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const cam = c.object as THREE.PerspectiveCamera;
    const dir = cam.position.clone().sub(c.target).normalize();
    const dist = THREE.MathUtils.lerp(6.2, 3.1, zoom);
    cam.position.copy(c.target).addScaledVector(dir, dist);
    c.update();
  }, [zoom]);

  return (
    <Canvas
      onCreated={(st) => noShaderChecks(st.gl)}
      shadows={T.shadows}
      dpr={[1, T.dpr]}
      frameloop={active ? 'demand' : 'never'}
      camera={{ position: [0, 2.0, 6.0], fov: typeof window !== 'undefined' && window.innerWidth < 768 ? 48 : 34 }}
      gl={{ antialias: q !== 'low', alpha: true }}
    >
      <Kick dep={`${active}-${zoom}`} />
      <CinematicLights shadows={T.shadows} shadowRes={T.shadowRes} envIntensity={0.5} exposure={0.8} />
      <Pedestal />
      <Model kind={kind} spin={spin} />
      <ContactShadows position={[0, -0.16, 0]} opacity={0.55} scale={6} blur={2.2} far={2} resolution={T.contactRes} />
      <OrbitControls
        ref={controls as never}
        target={[0, 0.45, 0]}
        enablePan={false}
        enableZoom={false}
        enableRotate={interactive}
        minPolarAngle={0.5}
        maxPolarAngle={1.45}
        enableDamping
      />
    </Canvas>
  );
}
