'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import * as THREE from 'three';
import gsap from 'gsap';
import type { VisualKind } from '@/lib/types';
import { SushiBox, FLOOR_Y } from './SushiBox';
import { createPiece, KIND_LABEL, ROLL_HEIGHT } from './sushi';
import { shisoTexture, woodTexture } from './textures';
import { isMobileViewport, prefersReducedMotion } from './utils';
import { CinematicLights, type LightAnim } from './CinematicLights';
import { getQuality, renderSettings } from './quality';
import { playSound } from '@/lib/sound';

/*
 * Signature hero: "Japanese food cinema".
 * One still, art-directed composition: a hinoki box opens under a warm key light, and three signature pieces are
 * served on a geta board in front of it, with lacquered chopsticks. Nothing floats, nothing spins.
 *
 * Rendering is fully on demand: frames are drawn only while the intro plays, while the camera eases toward the
 * pointer (desktop) or the scroll position (desktop), or while a hovered piece lifts. When nothing moves the GPU and
 * the main thread are idle, so taps, scrolling and page changes never wait for the 3D scene.
 */

const BOX_W = 5.2;
const BOX_D = 3.4;
const DIVIDER = 1.62;

const INSIDE: VisualKind[] = [
  'philadelphia', 'california', 'philadelphia', 'hot-crab',
  'cheese', 'hot-salmon', 'california', 'philadelphia',
  'hot-chicken', 'philadelphia', 'cheese', 'california',
];
const SERVED: VisualKind[] = ['philadelphia', 'tempura-shrimp', 'california'];

export interface HeroAnim extends LightAnim {
  enter: number; // box settles into the composition
  lid: number; // 0 closed → 1 open
  serve: number; // board with signature pieces slides in
  dolly: number; // camera moves from wide to final framing
  snap?: boolean; // jump the camera straight to its target on the next frame
}

/** Keeps drawing frames until `settled` returns true. */
function useSettle() {
  const invalidate = useThree((s) => s.invalidate);
  return (settled: boolean) => {
    if (!settled) invalidate();
  };
}

/** A piece that lifts slightly and shows its name on hover (pointer devices). */
function Piece({ kind, position, rotation, scale = 1, label = true }: { kind: VisualKind; position: [number, number, number]; rotation: [number, number, number]; scale?: number; label?: boolean }) {
  const obj = useMemo(() => createPiece(kind), [kind]);
  const ref = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const invalidate = useThree((s) => s.invalidate);
  const settle = useSettle();
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const ty = position[1] + (hover ? 0.14 : 0);
    g.position.y = THREE.MathUtils.lerp(g.position.y, ty, 1 - Math.exp(-Math.min(dt, 0.1) * 14));
    settle(Math.abs(g.position.y - ty) < 0.002);
  });
  return (
    <group
      ref={ref}
      position={position}
      rotation={rotation}
      scale={scale}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        invalidate();
      }}
      onPointerOut={() => {
        setHover(false);
        invalidate();
      }}
    >
      <primitive object={obj} />
      {hover && label && KIND_LABEL[kind] && (
        <Html position={[0, ROLL_HEIGHT + 0.32, 0]} center distanceFactor={7} zIndexRange={[20, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-kin/40 bg-ink/90 px-3 py-1 text-xs text-ivory">{KIND_LABEL[kind]}</div>
        </Html>
      )}
    </group>
  );
}

/** Geta serving board: a hinoki plank on two feet. */
function Geta({ children }: { children?: React.ReactNode }) {
  const wood = useMemo(() => new THREE.MeshPhysicalMaterial({ map: woodTexture('geta', '#c99a66'), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 }), []);
  return (
    <group>
      <mesh material={wood} position={[0, 0.2, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.1, 0.14, 1.25]} />
      </mesh>
      {[-1.55, 1.55].map((x) => (
        <mesh key={x} material={wood} position={[x, 0.07, 0]} castShadow>
          <boxGeometry args={[0.22, 0.14, 1.1]} />
        </mesh>
      ))}
      <group position={[0, 0.27, 0]}>{children}</group>
    </group>
  );
}

/** Lacquered chopsticks with gold tips, resting on a small ceramic rest. */
function Chopsticks() {
  const [lacquer, gold, ceramic, geo] = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.022, 0.045, 3.1, 10);
    g.rotateZ(Math.PI / 2);
    return [
      new THREE.MeshPhysicalMaterial({ color: '#160606', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.15 }),
      new THREE.MeshStandardMaterial({ color: '#c9a35b', metalness: 1, roughness: 0.3 }),
      new THREE.MeshPhysicalMaterial({ color: '#efe9df', roughness: 0.35, clearcoat: 0.6 }),
      g,
    ];
  }, []);
  return (
    <group position={[0.2, 0, 1.9]} rotation={[0, -0.12, 0]}>
      <mesh material={ceramic} position={[1.25, 0.06, 0]} castShadow>
        <capsuleGeometry args={[0.07, 0.22, 4, 10]} />
      </mesh>
      {[-0.07, 0.07].map((z, i) => (
        <group key={z} position={[0, 0.13 + i * 0.01, z]} rotation={[0, 0, -0.045]}>
          <mesh geometry={geo} material={lacquer} castShadow />
          <mesh material={gold} position={[1.38, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.047, 0.047, 0.32, 10]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Shiso leaf garnish (static). */
function Leaf({ position, rotation, scale = 1 }: { position: [number, number, number]; rotation: [number, number, number]; scale?: number }) {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const pts: THREE.Vector2[] = [];
    const n = 28;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(new THREE.Vector2(Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.55 * (i % 2 ? 0.86 : 1), t * 1.9));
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
  return <mesh geometry={geo} material={mat} position={position} rotation={rotation} scale={scale} castShadow />;
}

/** Dark slate table: absorbs light, so the food is the only bright thing in frame. */
function Table() {
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#121010', roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.6 }), []);
  return (
    <mesh material={mat} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 0]} receiveShadow>
      <circleGeometry args={[40, 48]} />
    </mesh>
  );
}

/** Camera: intro dolly, then eases toward pointer and scroll (desktop only), drawing frames only until it settles. */
function Rig({ mobile, anim }: { mobile: boolean; anim: React.MutableRefObject<HeroAnim> }) {
  const { camera, invalidate } = useThree();
  const settle = useSettle();
  const wide = useMemo(() => new THREE.Vector3(0, mobile ? 7.5 : 6.2, mobile ? 15 : 13.5), [mobile]);
  const final = useMemo(() => new THREE.Vector3(mobile ? 0 : -0.9, mobile ? 5.6 : 4.6, mobile ? 10.8 : 11.2), [mobile]);
  const high = useMemo(() => new THREE.Vector3(mobile ? 0 : -0.4, mobile ? 7.2 : 6.4, mobile ? 8.4 : 6.6), [mobile]);
  const target = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  const lookAt = useMemo(() => new THREE.Vector3(), []);
  const input = useRef({ x: 0, y: 0, s: 0 });

  useEffect(() => {
    if (mobile) return;
    const onMove = (e: PointerEvent) => {
      input.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      input.current.y = (e.clientY / window.innerHeight) * 2 - 1;
      invalidate();
    };
    const onScroll = () => {
      input.current.s = Math.min(1, window.scrollY / window.innerHeight);
      invalidate();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, [mobile, invalidate]);

  useFrame((_, dt) => {
    const a = anim.current;
    const i = input.current;
    target.lerpVectors(wide, final, a.dolly).lerp(high, i.s * 0.6);
    target.x += i.x * 0.35;
    target.y -= i.y * 0.18;
    // time-based easing (same feel at 20 or 120 fps): settles in about a second, then no more frames are drawn
    const k = a.snap ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    a.snap = false;
    camera.position.lerp(target, a.dolly < 1 ? 1 : k);
    // phones: aim below the set so it sits in the upper half of the screen, above the headline
    look.set(mobile ? 0 : 1.2, (mobile ? -2.3 : 0.9) - i.s * 0.4, mobile ? 0.6 : 0.3);
    lookAt.lerp(look, a.dolly < 1 || k === 1 ? 1 : k);
    camera.lookAt(lookAt);
    settle(camera.position.distanceToSquared(target) < 1e-4 && lookAt.distanceToSquared(look) < 1e-4);
  });
  return null;
}

function Composition({ mobile, anim, onLid }: { mobile: boolean; anim: React.MutableRefObject<HeroAnim>; onLid: () => void }) {
  const lid = useRef(0);
  const box = useRef<THREE.Group>(null);
  const board = useRef<THREE.Group>(null);
  const lidPlayed = useRef(false);
  const wasabi = useMemo(() => createPiece('wasabi'), []);
  const ginger = useMemo(() => createPiece('ginger'), []);
  const soy = useMemo(() => createPiece('soy'), []);

  useFrame(() => {
    const a = anim.current;
    lid.current = a.lid;
    if (!lidPlayed.current && a.lid > 0.05) {
      lidPlayed.current = true;
      onLid();
    }
    if (box.current) {
      box.current.position.y = -0.8 * (1 - a.enter);
      box.current.rotation.y = -0.32 - (1 - a.enter) * 0.25;
    }
    if (board.current) {
      board.current.position.z = 2.45 + (1 - a.serve) * 1.4;
      board.current.visible = a.serve > 0.001;
      board.current.scale.setScalar(0.9 + 0.1 * a.serve);
    }
  });

  const cols = 4;
  const cellX = (DIVIDER + BOX_W / 2) / cols;
  const cellZ = BOX_D / 3;
  // narrower desktop windows: slide the set further right so it never sits under the headline
  const aspect = useThree((st) => st.size.width / Math.max(1, st.size.height));
  // wide screens: the centred text column reaches further right, so the set moves right too
  const x = 3.2 + Math.max(0, 1.62 - aspect) * 2.4 + Math.max(0, aspect - 1.62) * 4.4;
  return (
    <group position={mobile ? [0, 0, 0] : [x, 0, -0.5]} scale={mobile ? 0.7 : aspect < 1.45 ? 0.76 : 0.92}>
      <group ref={box} position={[0, 0, -0.6]}>
        <group scale={0.82}>
          <SushiBox width={BOX_W} depth={BOX_D} openRef={lid} divider={DIVIDER}>
            {INSIDE.map((k, i) => (
              <Piece
                key={i}
                kind={k}
                position={[-BOX_W / 2 + cellX * ((i % cols) + 0.5), FLOOR_Y + ROLL_HEIGHT / 2, -BOX_D / 2 + cellZ * (Math.floor(i / cols) + 0.5)]}
                rotation={[0.04 * Math.sin(i), i * 1.7, 0.04 * Math.cos(i)]}
                scale={0.92}
              />
            ))}
            <primitive object={wasabi} position={[DIVIDER + 0.5, FLOOR_Y, -0.9]} />
            <primitive object={ginger} position={[DIVIDER + 0.5, FLOOR_Y, 0.1]} />
            <primitive object={soy} position={[DIVIDER + 0.5, FLOOR_Y, 1.05]} scale={0.95} />
          </SushiBox>
        </group>
      </group>
      <group ref={board} position={[-0.15, 0, 2.45]} rotation={[0, -0.18, 0]}>
        <Geta>
          {SERVED.map((k, i) => (
            <Piece
              key={k}
              kind={k}
              position={[(i - 1) * 1.25, k === 'tempura-shrimp' ? 0.12 : ROLL_HEIGHT / 2, 0]}
              rotation={k === 'tempura-shrimp' ? [0, 0.6, 0] : [0.05, i * 0.9, 0]}
              scale={k === 'tempura-shrimp' ? 0.95 : 1.05}
            />
          ))}
          <Leaf position={[-1.75, 0.02, -0.25]} rotation={[-1.45, 0, 0.9]} scale={0.38} />
        </Geta>
      </group>
      {!mobile && <Chopsticks />}
    </group>
  );
}

/**
 * Compiles every shader before the first visible frame. compileAsync uses KHR_parallel_shader_compile where the
 * browser has it, so shader linking happens off the main thread instead of freezing the page on the first draw.
 */
function Warmup({ onDone }: { onDone: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        onDone();
      }
    };
    const r = gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> };
    if (r.compileAsync) r.compileAsync(scene, camera).then(finish, finish);
    else finish();
    const t = setTimeout(finish, 4000); // never wait forever
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

/** Re-draws once when the scene becomes visible again (demand mode draws nothing by itself). */
function Wake({ active }: { active: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);
  return null;
}

export default function HeroScene({ active = true, onReady, onIntroText }: { active?: boolean; onReady?: () => void; onIntroText?: () => void }) {
  const [mobile] = useState(() => isMobileViewport());
  const [q] = useState(getQuality);
  const T = renderSettings(q);
  const anim = useRef<HeroAnim>({ light: 0, enter: 0, lid: 0, serve: 0, dolly: 0 });
  const invalidateRef = useRef<() => void>(() => {});
  const [leaving, setLeaving] = useState(false);
  const [compiled, setCompiled] = useState(false);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const stopRef = useRef<() => void>(() => {});
  const scrolledRef = useRef(false);
  useEffect(() => {
    const on = () => {
      if (window.scrollY > 40) scrolledRef.current = true;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  // a tap on any link means the visitor is leaving: stop drawing at once (even before the intro has started),
  // so the next page gets the whole device
  useEffect(() => {
    const onLeave = (e: Event) => {
      if ((e.target as HTMLElement | null)?.closest?.('a[href]')) {
        // switch the render loop off synchronously; a React state update would only land after the next page renders
        stopRef.current();
        tlRef.current?.pause();
        setLeaving(true);
      }
    };
    document.addEventListener('pointerdown', onLeave, true);
    return () => document.removeEventListener('pointerdown', onLeave, true);
  }, []);

  useEffect(() => {
    if (!compiled) return;
    onReady?.();
    const a = anim.current;
    // reduced motion, or the visitor is already scrolling: no intro, just the final frame (one draw)
    if (prefersReducedMotion() || scrolledRef.current) {
      Object.assign(a, { light: 1, enter: 1, lid: 1, serve: 1, dolly: 1, snap: true });
      onIntroText?.();
      invalidateRef.current();
      return;
    }
    // the intro follows wall-clock time even when frames are slow (weak phones), so it always finishes on schedule
    gsap.ticker.lagSmoothing(0);
    // short intro (≈3 s): light comes up, box settles, lid opens, board is served, camera finds its framing
    const tl = gsap.timeline({ delay: 0.2, onUpdate: () => invalidateRef.current() });
    tl.to(a, { light: 1, duration: 1.2, ease: 'power2.inOut' })
      .to(a, { enter: 1, duration: 1.1, ease: 'power3.out' }, 0.15)
      .to(a, { dolly: 1, duration: 2.4, ease: 'power2.inOut' }, 0.2)
      .to(a, { lid: 1, duration: 1.3, ease: 'power3.inOut' }, 0.9)
      .to(a, { serve: 1, duration: 1.0, ease: 'power3.out' }, 1.6)
      .call(() => onIntroText?.(), [], 1.0);
    tlRef.current = tl;
    // scrolling during the intro: jump to its final frame (one draw) so the 3D never competes with the scroll
    const onScroll = () => {
      if (tl.isActive()) {
        a.snap = true;
        tl.progress(1);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      tl.kill();
      window.removeEventListener('scroll', onScroll);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compiled]);

  return (
    <Canvas
      shadows={T.shadows}
      dpr={[1, T.dpr]}
      frameloop={active && !leaving && compiled ? 'demand' : 'never'}
      camera={{ position: [0, 6.2, 13.5], fov: mobile ? 40 : 32, near: 0.1, far: 60 }}
      gl={{ antialias: q !== 'low', powerPreference: 'high-performance', alpha: true }}
      onCreated={(state) => {
        invalidateRef.current = state.invalidate;
        // final stop: an inactive root neither renders nor accepts invalidate(), even if a later React update
        // (e.g. the shader warm-up finishing) re-applies the frameloop prop
        stopRef.current = () => {
          state.setFrameloop('never');
          state.internal.active = false;
        };
      }}
    >
      <Wake active={active && !leaving && compiled} />
      <fog attach="fog" args={['#0b0909', 13, 30]} />
      <CinematicLights anim={anim} shadows={T.shadows} shadowRes={T.shadowRes} />
      <Rig mobile={mobile} anim={anim} />
      <Table />
      <Composition mobile={mobile} anim={anim} onLid={() => playSound('open')} />
      {/* the set does not move after the intro, so the soft contact shadow is re-baked only while drawing */}
      <ContactShadows position={[0, 0.002, 0]} opacity={0.75} scale={18} blur={2.4} far={4} resolution={T.contactRes} color="#000" frames={Infinity} />
      {/* last child: its effect runs after the lights have set the environment map, so the compiled programs match */}
      <Warmup onDone={() => !leaving && setCompiled(true)} />
    </Canvas>
  );
}
