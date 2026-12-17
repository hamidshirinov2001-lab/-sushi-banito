'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import { useRouter } from 'next/navigation';
import type { VisualKind } from '@/lib/types';
import { Stage } from './Stage';
import { SushiBox, FLOOR_Y } from './SushiBox';
import { createPiece, KIND_LABEL, ROLL_HEIGHT } from './sushi';
import { shisoTexture } from './textures';
import { isMobileViewport, KIND_CATEGORY, prefersReducedMotion } from './utils';

const BOX_W = 5.2;
const BOX_D = 3.4;
const DIVIDER = 1.62;

const INSIDE: VisualKind[] = [
  'philadelphia', 'philadelphia', 'california', 'hot-crab',
  'california', 'cheese', 'hot-salmon', 'philadelphia',
  'hot-chicken', 'dragon', 'cheese', 'california',
];
const FLOATING: VisualKind[] = ['philadelphia', 'california', 'cheese', 'hot-crab', 'hot-chicken', 'hot-salmon', 'tempura-shrimp'];
const FLOATING_MOBILE: VisualKind[] = ['philadelphia', 'hot-crab', 'california', 'tempura-shrimp'];

function Piece({ kind, ...props }: { kind: VisualKind } & JSX.IntrinsicElements['group']) {
  const obj = useMemo(() => createPiece(kind), [kind]);
  return (
    <group {...props}>
      <primitive object={obj} />
    </group>
  );
}

function FloatingPiece({
  kind, index, total, anim, mobile, hovered, setHovered,
}: {
  kind: VisualKind; index: number; total: number; anim: React.MutableRefObject<{ lid: number; rise: number }>;
  mobile: boolean; hovered: number | null; setHovered: (i: number | null) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const router = useRouter();
  const obj = useMemo(() => createPiece(kind), [kind]);
  const spread = mobile ? 1.15 : 1.25;
  const a = (index / (total - 1) - 0.5) * Math.PI * spread;
  const radius = mobile ? 2.1 : 3.3;
  const target = new THREE.Vector3(Math.sin(a) * radius, (mobile ? 2.1 : 2.0) + Math.cos(a) * 0.55, -Math.cos(a) * 1.1 + 0.2);
  const start = new THREE.Vector3((index / total - 0.5) * 3, FLOOR_Y + 0.3, 0);
  const isHover = hovered === index;

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = THREE.MathUtils.clamp(anim.current.rise * 1.7 - index * 0.1, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    const time = clock.elapsedTime;
    g.position.lerpVectors(start, target, e);
    g.position.y += Math.sin(time * 0.9 + index * 1.3) * 0.09 * e + (isHover ? 0.18 : 0);
    const s = THREE.MathUtils.lerp(g.scale.x, (isHover ? 1.22 : 1) * (mobile ? 0.62 : 0.8) * (0.55 + 0.45 * e), 0.12);
    g.scale.setScalar(s);
    const tiltX = kind === 'tempura-shrimp' ? 0.4 : 1.0;
    g.rotation.x = THREE.MathUtils.lerp(0, tiltX, e) + Math.sin(time * 0.7 + index) * 0.06;
    g.rotation.y = Math.sin(time * 0.5 + index * 2) * 0.25 + (isHover ? Math.sin(time * 2) * 0.1 : 0);
    g.rotation.z = -a * 0.25 * e;
    g.visible = t > 0.001;
  });

  const cat = KIND_CATEGORY[kind];
  return (
    <group
      ref={ref}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(index); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHovered(null); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); router.push(cat ? `/menu?cat=${cat}` : '/menu'); }}
    >
      <primitive object={obj} />
      {isHover && (
        <Html position={[0, ROLL_HEIGHT + 0.35, 0]} center distanceFactor={7} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-leaf/40 bg-ink/85 px-4 py-1.5 text-sm text-ivory shadow-glow backdrop-blur">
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
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: shisoTexture(), roughness: 0.6, clearcoat: 0.25, side: THREE.DoubleSide, envMapIntensity: 0.35 }), []);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = rotation[2] + Math.sin(clock.elapsedTime * 0.8 + phase) * 0.05;
  });
  return <mesh ref={ref} geometry={geo} material={mat} position={position} rotation={rotation} scale={scale} castShadow />;
}

function Rig({ mobile }: { mobile: boolean }) {
  const { camera, pointer } = useThree();
  const base = useMemo(() => new THREE.Vector3(0, mobile ? 5.4 : 4.3, mobile ? 10.2 : 7.8), [mobile]);
  const top = useMemo(() => new THREE.Vector3(0, mobile ? 9.5 : 8.2, mobile ? 4.5 : 3.6), [mobile]);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const p = THREE.MathUtils.clamp(window.scrollY / window.innerHeight, 0, 1);
    v.lerpVectors(base, top, p);
    v.x += pointer.x * (mobile ? 0.25 : 0.7);
    v.y += pointer.y * (mobile ? 0.15 : 0.35);
    camera.position.lerp(v, 0.06);
    camera.lookAt(0, 1.0 - p * 0.6, 0);
  });
  return null;
}

function HeroContent({ mobile }: { mobile: boolean }) {
  const anim = useRef({ lid: 0, rise: 0 });
  const lid = useRef(0);
  const group = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const { pointer } = useThree();
  const floating = mobile ? FLOATING_MOBILE : FLOATING;

  useEffect(() => {
    if (prefersReducedMotion()) {
      anim.current.lid = 1;
      anim.current.rise = 1;
      return;
    }
    const tl = gsap.timeline({ delay: 0.5 });
    tl.to(anim.current, { lid: 1, duration: 1.8, ease: 'power3.inOut' }).to(anim.current, { rise: 1, duration: 2.2, ease: 'power2.out' }, '-=0.9');
    return () => {
      tl.kill();
    };
  }, []);

  useFrame(() => {
    lid.current = anim.current.lid;
    if (!group.current) return;
    const p = THREE.MathUtils.clamp(window.scrollY / window.innerHeight, 0, 1);
    group.current.rotation.y = THREE.MathUtils.lerp(group.current.rotation.y, -0.18 + p * 0.9 + pointer.x * 0.08, 0.06);
  });

  const cols = 4;
  const cellX = (DIVIDER + BOX_W / 2) / cols;
  const cellZ = BOX_D / 3;

  return (
    <group position={mobile ? [0, 1.35, 0] : [1.25, 0.15, 0]}>
    <group ref={group} scale={mobile ? 0.64 : 0.92}>
      <SushiBox width={BOX_W} depth={BOX_D} openRef={lid} divider={DIVIDER}>
        {INSIDE.map((k, i) => (
          <Piece
            key={i}
            kind={k}
            position={[-BOX_W / 2 + cellX * ((i % cols) + 0.5), FLOOR_Y + ROLL_HEIGHT / 2, -BOX_D / 2 + cellZ * (Math.floor(i / cols) + 0.5)]}
            rotation={[0.05 * Math.sin(i), i * 1.7, 0.05 * Math.cos(i)]}
            scale={0.92}
          />
        ))}
        <Piece kind="wasabi" position={[DIVIDER + 0.5, FLOOR_Y, -0.9]} />
        <Piece kind="ginger" position={[DIVIDER + 0.5, FLOOR_Y, 0.1]} />
        <Piece kind="soy" position={[DIVIDER + 0.5, FLOOR_Y, 1.05]} scale={0.95} />
      </SushiBox>
      <Leaf position={[-0.7, 0.5, -1.6]} rotation={[-0.35, 0.1, 0.4]} scale={0.78} />
      <Leaf position={[0.35, 0.5, -1.65]} rotation={[-0.35, -0.1, -0.35]} scale={0.7} phase={1.5} />
      {floating.map((k, i) => (
        <FloatingPiece key={k + i} kind={k} index={i} total={floating.length} anim={anim} mobile={mobile} hovered={hovered} setHovered={setHovered} />
      ))}
    </group>
    </group>
  );
}

export default function HeroScene({ active = true, onReady }: { active?: boolean; onReady?: () => void }) {
  const [mobile] = useState(() => isMobileViewport());
  return (
    <Canvas
      shadows={!mobile}
      dpr={[1, mobile ? 1.5 : 2]}
      frameloop={active ? 'always' : 'never'}
      camera={{ position: [0, 4.3, 7.8], fov: mobile ? 42 : 34, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      onCreated={() => onReady?.()}
    >
      <fog attach="fog" args={['#5a0000', 16, 34]} />
      <Stage shadows={!mobile} />
      <Rig mobile={mobile} />
      <HeroContent mobile={mobile} />
      <ContactShadows position={[0, 0, 0]} opacity={0.75} scale={18} blur={2.4} far={5} resolution={mobile ? 256 : 512} color="#000" />
      <Sparkles count={mobile ? 18 : 45} scale={[12, 5, 7]} position={[0, 2.5, 0]} size={2.2} speed={0.25} color="#FFB27A" opacity={0.6} />
    </Canvas>
  );
}
