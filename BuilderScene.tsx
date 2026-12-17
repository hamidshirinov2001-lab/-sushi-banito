'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls, Html } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import type { VisualKind } from '@/lib/types';
import { Stage } from './Stage';
import { SushiBox, FLOOR_Y } from './SushiBox';
import { createPiece, ROLL_HEIGHT } from './sushi';
import { isMobileViewport } from './utils';

export const BOX_W = 6.6;
export const BOX_D = 4.2;
const DIVIDER = 1.75;
const COLS = 8;
const ROWS = 5;
export const BOX_CAPACITY = COLS * ROWS;

export interface BoxPiece {
  key: string;
  kind: VisualKind;
  label: string;
}

const cellPos = (i: number) => {
  const regionW = DIVIDER + BOX_W / 2 - 0.1;
  const cx = regionW / COLS;
  const cz = BOX_D / ROWS;
  return new THREE.Vector3(-BOX_W / 2 + 0.05 + cx * ((i % COLS) + 0.5), FLOOR_Y, -BOX_D / 2 + cz * (Math.floor(i / COLS) + 0.5));
};

function Slot({ piece, index, leaving }: { piece: BoxPiece; index: number; leaving: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const obj = useMemo(() => createPiece(piece.kind), [piece.kind]);
  const [hover, setHover] = useState(false);
  const target = cellPos(index);
  const isShrimp = piece.kind === 'tempura-shrimp';
  const baseScale = isShrimp ? 0.33 : 0.56;
  const seed = useMemo(() => Math.random() * 6, []);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.position.set(target.x, target.y + 3.2, target.z);
    g.scale.setScalar(0.01);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.pow(0.0008, dt);
    const ty = leaving ? target.y + 2.5 : target.y + (isShrimp ? 0.02 : (ROLL_HEIGHT * baseScale) / 2) + (hover ? 0.18 : 0);
    g.position.x += (target.x - g.position.x) * k;
    g.position.z += (target.z - g.position.z) * k;
    g.position.y += (ty - g.position.y) * k;
    const ts = leaving ? 0.001 : baseScale * (hover ? 1.15 : 1);
    g.scale.setScalar(g.scale.x + (ts - g.scale.x) * k);
    g.rotation.y = seed + (hover ? Math.sin(performance.now() / 300) * 0.15 : 0);
  });

  return (
    <group
      ref={ref}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); }}
      onPointerOut={() => setHover(false)}
    >
      <primitive object={obj} />
      {hover && !leaving && (
        <Html position={[0, 1.1, 0]} center distanceFactor={8} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full bg-ink/90 px-3 py-1 text-xs text-ivory ring-1 ring-leaf/40">{piece.label}</div>
        </Html>
      )}
    </group>
  );
}

/** Keeps the whole box in frame for any canvas aspect ratio */
function FitCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * (size.width / size.height));
    const need = Math.max((BOX_W / 2 + 0.5) / Math.tan(hfov / 2), (BOX_D / 2 + 1.4) / Math.tan(vfov / 2));
    const dir = new THREE.Vector3(0, 0.78, 0.63).normalize();
    cam.position.copy(dir.multiplyScalar(need * 1.05));
    cam.lookAt(0, 0.2, 0);
  }, [camera, size.width, size.height]);
  return null;
}

function Extra({ kind, on, z }: { kind: VisualKind; on: boolean; z: number }) {
  const ref = useRef<THREE.Group>(null);
  const obj = useMemo(() => createPiece(kind), [kind]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.pow(0.001, dt);
    const s = on ? 0.82 : 0.001;
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
    g.visible = g.scale.x > 0.01;
  });
  return (
    <group ref={ref} position={[DIVIDER + (BOX_W / 2 - DIVIDER) / 2, FLOOR_Y, z]} scale={0.001}>
      <primitive object={obj} />
    </group>
  );
}

export default function BuilderScene({
  pieces,
  extras,
}: {
  pieces: BoxPiece[];
  extras: { soy: boolean; wasabi: boolean; ginger: boolean; sauce: boolean };
}) {
  const [mobile] = useState(() => isMobileViewport());
  const open = useRef(0);
  // keep removed pieces briefly so they can animate out
  const [shown, setShown] = useState<{ p: BoxPiece; leaving: boolean }[]>([]);
  useEffect(() => {
    setShown((prev) => {
      const keys = new Set(pieces.map((p) => p.key));
      const leaving = prev.filter((s) => !keys.has(s.p.key)).map((s) => ({ ...s, leaving: true }));
      return [...pieces.map((p) => ({ p, leaving: false })), ...leaving];
    });
    const t = setTimeout(() => setShown((s) => s.filter((x) => !x.leaving)), 550);
    return () => clearTimeout(t);
  }, [pieces]);

  useEffect(() => {
    const tw = gsap.to(open, { current: 1, duration: 1.4, ease: 'power3.inOut', delay: 0.2 });
    return () => {
      tw.kill();
    };
  }, []);

  const visibleIndex = new Map<string, number>();
  pieces.slice(0, BOX_CAPACITY).forEach((p, i) => visibleIndex.set(p.key, i));

  return (
    <Canvas
      shadows={!mobile}
      dpr={[1, mobile ? 1.5 : 2]}
      camera={{ position: [0, mobile ? 11.5 : 8.6, mobile ? 7.5 : 7.4], fov: 36 }}
      gl={{ antialias: true, alpha: true }}
    >
      <FitCamera />
      <Stage shadows={!mobile} envIntensity={0.6} />
      <SushiBox width={BOX_W} depth={BOX_D} openRef={open} divider={DIVIDER}>
        {shown.map(({ p, leaving }) => {
          const idx = visibleIndex.get(p.key);
          if (idx == null && !leaving) return null;
          return <Slot key={p.key} piece={p} index={idx ?? 0} leaving={leaving} />;
        })}
        <Extra kind="soy" on={extras.soy} z={-1.45} />
        <Extra kind="wasabi" on={extras.wasabi} z={-0.45} />
        <Extra kind="ginger" on={extras.ginger} z={0.5} />
        <Extra kind="sauce" on={extras.sauce} z={1.45} />
      </SushiBox>
      <ContactShadows position={[0, 0, 0]} opacity={0.7} scale={16} blur={2.4} far={4} resolution={mobile ? 256 : 512} />
      <OrbitControls
        enablePan={false}
        enableZoom
        minDistance={6}
        maxDistance={24}
        minPolarAngle={0.25}
        maxPolarAngle={1.15}
        minAzimuthAngle={-0.8}
        maxAzimuthAngle={0.8}
        target={[0, 0.2, 0]}
        enableDamping
      />
    </Canvas>
  );
}
