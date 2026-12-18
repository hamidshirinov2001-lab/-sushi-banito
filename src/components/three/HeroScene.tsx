'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, PerformanceMonitor, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { useRouter } from 'next/navigation';
import type { VisualKind } from '@/lib/types';
import { SushiBox, FLOOR_Y } from './SushiBox';
import { createPiece, KIND_LABEL, ROLL_HEIGHT } from './sushi';
import { shisoTexture } from './textures';
import { isMobileViewport, KIND_CATEGORY, prefersReducedMotion } from './utils';
import { CinematicLights, type LightAnim } from './CinematicLights';
import { degradeQuality, getQuality, renderSettings } from './quality';
import { FrameCap, loopMode } from './FrameCap';
import { playSound } from '@/lib/sound';

const BOX_W = 5.2;
const BOX_D = 3.4;
const DIVIDER = 1.62;

const INSIDE: VisualKind[] = [
  'philadelphia', 'california', 'philadelphia', 'hot-crab',
  'cheese', 'hot-salmon', 'california', 'philadelphia',
  'hot-chicken', 'philadelphia', 'cheese', 'california',
];
const FLOATING: VisualKind[] = ['philadelphia', 'california', 'tempura-shrimp', 'hot-salmon', 'cheese'];
const FLOATING_MOBILE: VisualKind[] = ['philadelphia', 'tempura-shrimp', 'california'];

/** Shared animation state driven by the GSAP intro timeline */
export interface HeroAnim extends LightAnim {
  enter: number; // box slides into the composition
  lid: number; // 0 closed → 1 open
  rise: number; // floating pieces lift out
  dolly: number; // camera moves closer
}

function useHover(label: string | undefined) {
  const [hover, setHover] = useState(false);
  const bind = {
    onPointerOver: (e: { stopPropagation: () => void }) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; },
    onPointerOut: () => { setHover(false); document.body.style.cursor = ''; },
  };
  return { hover, bind, label };
}

/** A piece inside the box: lifts and glows softly when hovered */
function BoxPiece({ kind, position, rotation }: { kind: VisualKind; position: [number, number, number]; rotation: [number, number, number] }) {
  const obj = useMemo(() => createPiece(kind), [kind]);
  const ref = useRef<THREE.Group>(null);
  const { hover, bind } = useHover(KIND_LABEL[kind]);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    g.position.y = THREE.MathUtils.lerp(g.position.y, position[1] + (hover ? 0.16 : 0), 0.15);
    g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, hover ? 1.0 : 0.92, 0.15));
  });
  return (
    <group ref={ref} position={position} rotation={rotation} scale={0.92} {...bind}>
      <primitive object={obj} />
      {hover && (
        <>
          <pointLight position={[0, 0.9, 0.4]} intensity={2.2} distance={1.8} color="#ffd9b0" />
          {KIND_LABEL[kind] && (
            <Html position={[0, ROLL_HEIGHT + 0.3, 0]} center distanceFactor={7} zIndexRange={[20, 0]}>
              <div className="pointer-events-none whitespace-nowrap rounded-full border border-kin/40 bg-ink/85 px-3 py-1 text-xs text-ivory backdrop-blur">{KIND_LABEL[kind]}</div>
            </Html>
          )}
        </>
      )}
    </group>
  );
}

function FloatingPiece({ kind, index, total, anim, mobile }: { kind: VisualKind; index: number; total: number; anim: React.MutableRefObject<HeroAnim>; mobile: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const router = useRouter();
  const obj = useMemo(() => createPiece(kind), [kind]);
  const { hover, bind } = useHover(KIND_LABEL[kind]);
  const a = (index / Math.max(1, total - 1) - 0.5) * Math.PI * (mobile ? 1.1 : 1.2);
  const radius = mobile ? 1.9 : 2.75;
  const target = useMemo(() => new THREE.Vector3(Math.sin(a) * radius, (mobile ? 2.0 : 1.95) + Math.cos(a) * 0.5, -Math.cos(a) * 1.1 + 0.2), [a, radius, mobile]);
  const start = useMemo(() => new THREE.Vector3((index / total - 0.5) * 2.5, FLOOR_Y + 0.3, 0), [index, total]);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = THREE.MathUtils.clamp(anim.current.rise * 1.6 - index * 0.12, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    const time = clock.elapsedTime;
    g.position.lerpVectors(start, target, e);
    g.position.y += Math.sin(time * 0.8 + index * 1.3) * 0.08 * e + (hover ? 0.15 : 0);
    const s = THREE.MathUtils.lerp(g.scale.x, (hover ? 1.18 : 1) * (mobile ? 0.62 : 0.8) * (0.5 + 0.5 * e), 0.12);
    g.scale.setScalar(s);
    g.rotation.x = THREE.MathUtils.lerp(0, kind === 'tempura-shrimp' ? 0.4 : 1.0, e) + Math.sin(time * 0.6 + index) * 0.05;
    g.rotation.y = Math.sin(time * 0.45 + index * 2) * 0.22;
    g.rotation.z = -a * 0.25 * e;
    g.visible = t > 0.001;
  });
  const cat = KIND_CATEGORY[kind];
  return (
    <group ref={ref} {...bind} onClick={(e) => { e.stopPropagation(); router.push(cat ? `/menu?cat=${cat}` : '/menu'); }}>
      <primitive object={obj} />
      {hover && (
        <Html position={[0, ROLL_HEIGHT + 0.35, 0]} center distanceFactor={7} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-kin/40 bg-ink/85 px-4 py-1.5 text-sm text-ivory shadow-glow backdrop-blur">
            {KIND_LABEL[kind]} <span className="ml-1 text-sushi">→</span>
          </div>
        </Html>
      )}
    </group>
  );
}

/** Serrated shiso leaves, like on the logo */
function Leaf({ position, rotation, scale = 1, phase = 0 }: { position: [number, number, number]; rotation: [number, number, number]; scale?: number; phase?: number }) {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const pts: THREE.Vector2[] = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.55 * (i % 2 ? 0.86 : 1);
      pts.push(new THREE.Vector2(w, t * 1.9));
    }
    s.moveTo(0, 0);
    pts.forEach((p) => s.lineTo(p.x, p.y));
    [...pts].reverse().forEach((p) => s.lineTo(-p.x, p.y));
    const g = new THREE.ShapeGeometry(s, 4);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setZ(i, -x * x * 0.6 + Math.sin(y * 2) * 0.05);
      uv.setXY(i, x / 1.1 + 0.5, y / 1.9);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: shisoTexture(), color: '#b9c9a8', roughness: 0.6, clearcoat: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.3 }), []);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = rotation[2] + Math.sin(clock.elapsedTime * 0.8 + phase) * 0.05;
  });
  return <mesh ref={ref} geometry={geo} material={mat} position={position} rotation={rotation} scale={scale} castShadow />;
}

/** Camera: intro dolly, pointer/touch parallax, scroll-driven perspective change */
function Rig({ mobile, anim }: { mobile: boolean; anim: React.MutableRefObject<HeroAnim> }) {
  const { camera, pointer } = useThree();
  const far = useMemo(() => new THREE.Vector3(0, mobile ? 6.4 : 5.4, mobile ? 13.5 : 11), [mobile]);
  const base = useMemo(() => new THREE.Vector3(0, mobile ? 5.2 : 4.5, mobile ? 10.4 : 8.8), [mobile]);
  const top = useMemo(() => new THREE.Vector3(0, mobile ? 9.5 : 8.2, mobile ? 4.5 : 3.4), [mobile]);
  const v = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const p = THREE.MathUtils.clamp(window.scrollY / window.innerHeight, 0, 1);
    v.lerpVectors(far, base, anim.current.dolly);
    v.lerp(top, p);
    v.x += pointer.x * (mobile ? 0.3 : 0.75);
    v.y += pointer.y * (mobile ? 0.18 : 0.35);
    camera.position.lerp(v, 0.05);
    look.set(0, 1.0 - p * 0.6, 0);
    camera.lookAt(look);
  });
  return null;
}

function HeroContent({ mobile, anim, onLid }: { mobile: boolean; anim: React.MutableRefObject<HeroAnim>; onLid: () => void }) {
  const lid = useRef(0);
  const group = useRef<THREE.Group>(null);
  const enterRef = useRef<THREE.Group>(null);
  const { pointer } = useThree();
  const floating = mobile ? FLOATING_MOBILE : FLOATING;
  const lidPlayed = useRef(false);

  useFrame(() => {
    lid.current = anim.current.lid;
    if (!lidPlayed.current && anim.current.lid > 0.05) {
      lidPlayed.current = true;
      onLid();
    }
    if (enterRef.current) {
      const e = anim.current.enter;
      enterRef.current.position.set(0, -1.6 * (1 - e), -4 * (1 - e));
      enterRef.current.rotation.y = (1 - e) * -0.6;
    }
    if (!group.current) return;
    const p = THREE.MathUtils.clamp(window.scrollY / window.innerHeight, 0, 1);
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, -0.2 + p * 0.9 + pointer.x * 0.08, 0.06);
  });

  const cols = 4;
  const cellX = (DIVIDER + BOX_W / 2) / cols;
  const cellZ = BOX_D / 3;

  return (
    <group position={mobile ? [0, 2.2, 0] : [1.15, 0.1, 0]}>
      <group ref={enterRef}>
        <group ref={group} scale={mobile ? 0.54 : 0.86}>
          <SushiBox width={BOX_W} depth={BOX_D} openRef={lid} divider={DIVIDER}>
            {INSIDE.map((k, i) => (
              <BoxPiece
                key={i}
                kind={k}
                position={[-BOX_W / 2 + cellX * ((i % cols) + 0.5), FLOOR_Y + ROLL_HEIGHT / 2, -BOX_D / 2 + cellZ * (Math.floor(i / cols) + 0.5)]}
                rotation={[0.04 * Math.sin(i), i * 1.7, 0.04 * Math.cos(i)]}
              />
            ))}
            <primitive object={useMemo(() => createPiece('wasabi'), [])} position={[DIVIDER + 0.5, FLOOR_Y, -0.9]} />
            <primitive object={useMemo(() => createPiece('ginger'), [])} position={[DIVIDER + 0.5, FLOOR_Y, 0.1]} />
            <primitive object={useMemo(() => createPiece('soy'), [])} position={[DIVIDER + 0.5, FLOOR_Y, 1.05]} scale={0.95} />
          </SushiBox>
          <Leaf position={[-0.9, 0.45, -1.7]} rotation={[-0.55, 0.1, 0.45]} scale={0.52} />
          <Leaf position={[0.1, 0.45, -1.75]} rotation={[-0.55, -0.1, -0.4]} scale={0.46} phase={1.5} />
          {floating.map((k, i) => (
            <FloatingPiece key={k + i} kind={k} index={i} total={floating.length} anim={anim} mobile={mobile} />
          ))}
        </group>
      </group>
    </group>
  );
}

export default function HeroScene({ active = true, onReady, onIntroText }: { active?: boolean; onReady?: () => void; onIntroText?: () => void }) {
  const [mobile] = useState(() => isMobileViewport());
  const [q, setQ] = useState(getQuality);
  const T = renderSettings(q);
  const [fps, setFps] = useState(T.fps);
  const anim = useRef<HeroAnim>({ light: 0, enter: 0, lid: 0, rise: 0, dolly: 0 });

  useEffect(() => {
    const a = anim.current;
    if (prefersReducedMotion()) {
      Object.assign(a, { light: 1, enter: 1, lid: 1, rise: 1, dolly: 1 });
      onIntroText?.();
      return;
    }
    // intro runs on wall-clock time even when frames are slow (weak phones), so it always finishes on schedule
    gsap.ticker.lagSmoothing(0);
    // cinematic intro: darkness → spotlight → box enters → lid opens → pieces rise → camera moves in → type
    const tl = gsap.timeline({ delay: 0.35 });
    tl.to(a, { light: 1, duration: 1.6, ease: 'power2.inOut' })
      .to(a, { enter: 1, duration: 1.7, ease: 'power3.out' }, 0.5)
      .to(a, { lid: 1, duration: 1.9, ease: 'power3.inOut' }, 1.9)
      .to(a, { dolly: 1, duration: 2.8, ease: 'power2.inOut' }, 2.2)
      .to(a, { rise: 1, duration: 2.2, ease: 'power2.out' }, 3.0)
      .call(() => onIntroText?.(), [], 3.3);
    return () => {
      tl.kill();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Canvas
      shadows={T.shadows}
      dpr={[1, T.dpr]}
      frameloop={loopMode(active, fps)}
      camera={{ position: [0, 5.4, 11], fov: mobile ? 42 : 34, near: 0.1, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance', alpha: true }}
      onCreated={() => onReady?.()}
    >
      <FrameCap fps={fps} active={active} pauseOnScroll />
      <PerformanceMonitor
        onDecline={() => {
          degradeQuality();
          setQ(getQuality());
          // still struggling on a phone: render fewer frames instead of stalling the page
          if (T.touch) setFps((f) => Math.max(20, (f || 30) - 6));
        }}
        flipflops={3}
      />
      <fog attach="fog" args={['#0b0909', 14, 32]} />
      <CinematicLights anim={anim} shadows={T.shadows} shadowRes={T.shadowRes} />
      <Rig mobile={mobile} anim={anim} />
      <HeroContent mobile={mobile} anim={anim} onLid={() => playSound('open')} />
      <ContactShadows position={[0, -0.012, 0]} opacity={0.8} scale={18} blur={2.6} far={5} resolution={T.contactRes} color="#000" />
      {T.sparkles > 0 && <Sparkles count={T.sparkles} scale={[9, 5, 6]} position={[0.8, 3, 0]} size={1.6} speed={0.2} color="#ffd9a8" opacity={0.35} />}
    </Canvas>
  );
}
