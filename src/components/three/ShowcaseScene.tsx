'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import type { VisualKind } from '@/lib/types';
import { createPiece } from './sushi';
import { CinematicLights } from './CinematicLights';
import { getQuality, renderSettings } from './quality';
import { FrameCap, loopMode } from './FrameCap';
import { prefersReducedMotion } from './utils';

/** One model on a slate pedestal; swaps with a turn-and-scale transition. */
function Model({ kind, onSwap }: { kind: VisualKind; onSwap?: () => void }) {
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
  const scale = obj.userData.isRoll ? 2.1 : shown === 'tempura-shrimp' ? 1.6 : 1.45;

  useEffect(() => {
    if (kind !== shown) {
      phase.current = 'out';
      t.current = 0;
    }
  }, [kind, shown]);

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
    g.position.y = (obj.userData.isRoll ? 0.62 : 0.05) + Math.sin(performance.now() / 1400) * 0.03;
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

export default function ShowcaseScene({ kind, active, zoom, interactive }: { kind: VisualKind; active: boolean; zoom: number; interactive: boolean }) {
  const q = getQuality();
  const T = renderSettings(q);
  const controls = useRef<OrbitImpl>(null);
  const reduce = prefersReducedMotion();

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
      shadows={T.shadows}
      dpr={[1, T.dpr]}
      frameloop={loopMode(active, T.fps)}
      camera={{ position: [0, 2.0, 6.0], fov: typeof window !== 'undefined' && window.innerWidth < 768 ? 48 : 34 }}
      gl={{ antialias: q !== 'low', alpha: true }}
    >
      <FrameCap fps={T.fps} active={active} pauseOnScroll />
      <CinematicLights shadows={T.shadows} shadowRes={T.shadowRes} envIntensity={0.6} />
      <Pedestal />
      <Model kind={kind} />
      <ContactShadows position={[0, -0.16, 0]} opacity={0.55} scale={6} blur={2.2} far={2} resolution={T.contactRes} />
      <OrbitControls
        ref={controls as never}
        target={[0, 0.2, 0]}
        enablePan={false}
        enableZoom={false}
        enableRotate={interactive}
        autoRotate={!reduce}
        autoRotateSpeed={0.9}
        minPolarAngle={0.5}
        maxPolarAngle={1.45}
        enableDamping
      />
    </Canvas>
  );
}
