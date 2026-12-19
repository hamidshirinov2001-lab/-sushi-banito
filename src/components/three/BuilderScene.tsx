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
import { getQuality, renderSettings, TIER } from './quality';
import { disposeObject, noShaderChecks } from './utils';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';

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
  const born = useMemo(() => performance.now(), []);
  const glow = useRef<THREE.PointLight>(null);

  useEffect(() => {
    const g = ref.current;
    if (!g) return;
    g.position.set(target.x, target.y + 3.2, target.z);
    g.scale.setScalar(0.01);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => () => disposeObject(obj), [obj]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.pow(0.0008, Math.min(dt, 0.1));
    const ty = leaving ? target.y + 2.5 : target.y + (isShrimp ? 0.02 : (ROLL_HEIGHT * baseScale) / 2) + (hover ? 0.18 : 0);
    g.position.x += (target.x - g.position.x) * k;
    g.position.z += (target.z - g.position.z) * k;
    g.position.y += (ty - g.position.y) * k;
    const ts = leaving ? 0.001 : baseScale * (hover ? 1.15 : 1);
    g.scale.setScalar(g.scale.x + (ts - g.scale.x) * k);
    // hover: a small fixed turn instead of a never-ending wiggle, so a resting pointer does not keep the GPU busy
    g.rotation.y += (seed + (hover ? 0.35 : 0) - g.rotation.y) * k;
    // newly added piece: a warm highlight that fades out
    const age = (performance.now() - born) / 1000;
    if (glow.current) {
      glow.current.intensity = leaving ? 0 : Math.max(0, 1 - age / 1.6) * 3.5 + (hover ? 1.5 : 0);
      glow.current.visible = glow.current.intensity > 0.01;
    }
    // on-demand rendering: ask for another frame only while this piece is still moving or glowing
    const moving =
      Math.abs(target.x - g.position.x) + Math.abs(target.z - g.position.z) + Math.abs(ty - g.position.y) > 0.002 ||
      Math.abs(ts - g.scale.x) > 0.002 ||
      Math.abs(seed + (hover ? 0.35 : 0) - g.rotation.y) > 0.002 ||
      (!leaving && age < 1.7);
    if (moving) invalidate();
  });

  return (
    <group
      ref={ref}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); invalidate(); }}
      onPointerOut={() => { setHover(false); invalidate(); }}
    >
      <primitive object={obj} />
      <pointLight ref={glow} position={[0, 1.6, 0.6]} distance={2.6} decay={1.5} color="#ffd6a8" intensity={0} />
      {hover && !leaving && (
        <Html position={[0, 1.1, 0]} center distanceFactor={8} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full bg-ink/90 px-3 py-1 text-xs text-ivory ring-1 ring-leaf/40">{piece.label}</div>
        </Html>
      )}
    </group>
  );
}

/** As the box fills, the orbit target drifts gently towards the filled area */
function FollowFill({ count, controls }: { count: number; controls: React.MutableRefObject<OrbitImpl | null> }) {
  const want = useMemo(() => {
    if (!count) return new THREE.Vector3(0, 0.2, 0);
    const n = Math.min(count, BOX_CAPACITY);
    const c = new THREE.Vector3();
    for (let i = 0; i < n; i++) c.add(cellPos(i));
    c.divideScalar(n);
    return new THREE.Vector3(c.x * 0.35, 0.2, c.z * 0.35);
  }, [count]);
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    invalidate();
  }, [want, invalidate]);
  useFrame((_, dt) => {
    const c = controls.current;
    if (!c) return;
    c.target.lerp(want, 1 - Math.exp(-Math.min(dt, 0.1) * 2.5));
    if (c.target.distanceToSquared(want) > 1e-5) {
      c.update();
      invalidate();
    }
  });
  return null;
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
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => () => disposeObject(obj), [obj]);
  useEffect(() => {
    invalidate();
  }, [on, invalidate]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const k = 1 - Math.pow(0.001, Math.min(dt, 0.1));
    const s = on ? 0.82 : 0.001;
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
    g.visible = g.scale.x > 0.01;
    if (Math.abs(s - g.scale.x) > 0.002) invalidate();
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
  const T = TIER[getQuality()];
  const R = renderSettings();
  // a tap on a link means the visitor is leaving: stop drawing so the next page loads without competing frames
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const on = (e: Event) => (e.target as HTMLElement | null)?.closest?.('a[href]') && setLeaving(true);
    document.addEventListener('pointerdown', on, true);
    return () => document.removeEventListener('pointerdown', on, true);
  }, []);
  const controls = useRef<OrbitImpl | null>(null);
  const invalidateRef = useRef<() => void>(() => {});
  // render only while the box is on screen and the tab is visible; otherwise not a single frame
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrap.current;
    const io = el ? new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting)) : null;
    if (el && io) io.observe(el);
    const vis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', vis);
    return () => {
      io?.disconnect();
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);
  const running = onScreen && tabVisible && !leaving;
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
    const tw = gsap.to(open, { current: 1, duration: 1.4, ease: 'power3.inOut', delay: 0.2, onUpdate: () => invalidateRef.current() });
    return () => {
      tw.kill();
    };
  }, []);

  const visibleIndex = new Map<string, number>();
  pieces.slice(0, BOX_CAPACITY).forEach((p, i) => visibleIndex.set(p.key, i));

  return (
    <div ref={wrap} className="absolute inset-0">
    <Canvas
      shadows={T.shadows && !mobile}
      dpr={[1, R.dpr]}
      frameloop={running ? 'demand' : 'never'}
      onCreated={(st) => {
        noShaderChecks(st.gl);
        invalidateRef.current = st.invalidate;
        st.invalidate();
      }}
      camera={{ position: [0, mobile ? 11.5 : 8.6, mobile ? 7.5 : 7.4], fov: 36 }}
      gl={{ antialias: true, alpha: true }}
    >
      <Wake on={running} />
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
      <FollowFill count={pieces.length} controls={controls} />
      <ContactShadows position={[0, -0.012, 0]} opacity={0.7} scale={16} blur={2.4} far={4} resolution={mobile ? 256 : 512} />
      <OrbitControls
        ref={controls as never}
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
    </div>
  );
}

/** One frame when rendering resumes (back on screen / tab visible): demand mode draws nothing by itself. */
function Wake({ on }: { on: boolean }) {
  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    if (on) invalidate();
  }, [on, invalidate]);
  return null;
}
