'use client';
/* 3D preview of a sushi cake. Every kind of roll is drawn with instancing (one draw call per part, however many pieces),
 * and a frame is rendered only when something changes or the visitor turns the cake. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import type { VisualKind } from '@/lib/types';
import { BASES, LAYER, THEMES, type CakeDesign, type CakeLayout, type CakePiece } from '@/lib/cake';
import { createRealRoll, H, ROLL_DEFS } from './rolls';
import { woodTexture } from './textures';
import { Stage } from './Stage';
import { renderSettings } from './quality';
import { noShaderChecks, prefersReducedMotion } from './utils';

export type CakeView = 'angle' | 'top' | 'side';
/** thickness of the plate and of the coloured board: pieces stand on top of both */
const FLOOR = 0.2;
const PIECE = 0.985;

/** All pieces of one kind. The prototype roll's meshes become instanced meshes with one matrix per piece. */
function Rolls({ kind, pieces }: { kind: VisualKind; pieces: CakePiece[] }) {
  const group = useMemo(() => {
    const proto = createRealRoll(ROLL_DEFS[kind] ? kind : 'maki', true);
    proto.updateMatrixWorld(true);
    const places = pieces.map(({ slot }, i) =>
      new THREE.Matrix4().compose(
        new THREE.Vector3(slot.x, FLOOR + slot.y + H / 2, slot.z),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i * 2.399) % (Math.PI * 2)),
        new THREE.Vector3(PIECE, 1, PIECE),
      ),
    );
    // details on the upper face (sauce, seeds) are only drawn where nothing stands on the piece
    const open = places.filter((_, i) => pieces[i].slot.open);
    const out = new THREE.Group();
    const m = new THREE.Matrix4(), own = new THREE.Matrix4();
    proto.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const inst = (mesh as THREE.InstancedMesh).isInstancedMesh ? (mesh as THREE.InstancedMesh) : null;
      const list = new THREE.Vector3().setFromMatrixPosition(mesh.matrixWorld).y > H / 2 + 0.005 || inst ? open : places;
      const per = inst ? inst.count : 1;
      if (!list.length) return;
      const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, list.length * per);
      let n = 0;
      for (const p of list)
        for (let j = 0; j < per; j++) {
          m.multiplyMatrices(p, mesh.matrixWorld);
          if (inst) { inst.getMatrixAt(j, own); m.multiply(own); }
          im.setMatrixAt(n++, m);
        }
      im.castShadow = !inst;
      im.receiveShadow = true;
      out.add(im);
    });
    return out;
  }, [kind, pieces]);
  // geometries and materials belong to the shared roll cache; only the instance buffers are ours to free
  useEffect(() => () => group.children.forEach((c) => (c as THREE.InstancedMesh).dispose()), [group]);
  return <primitive object={group} />;
}

/** the studio light is strong: a deeper paint gives the chosen colour on screen */
const boardColor = (c: string) => new THREE.Color(c).multiplyScalar(c === BASES.ivory.color ? 0.8 : 0.42);

function Plate({ design, radius }: { design: CakeDesign; radius: number }) {
  const R = radius + 0.95;
  const profile = useMemo(() => {
    const p = design.plate === 'ceramic'
      ? [[0, 0], [R * 0.62, 0], [R * 0.8, 0.05], [R, 0.2], [R, 0.24], [R * 0.8, 0.13], [0, 0.12]]
      : [[0, 0], [R - 0.05, 0], [R, 0.03], [R, 0.1], [R - 0.03, 0.12], [0, 0.12]];
    return p.map(([x, y]) => new THREE.Vector2(x, y));
  }, [design.plate, R]);
  const mat = useMemo(() => {
    if (design.plate === 'slate') return new THREE.MeshPhysicalMaterial({ color: '#0f0f12', roughness: 0.7, clearcoat: 0.12, clearcoatRoughness: 0.7 });
    if (design.plate === 'wood') return new THREE.MeshPhysicalMaterial({ map: woodTexture('hinoki', '#c79a69'), roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    return new THREE.MeshPhysicalMaterial({ color: '#f2ede3', roughness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.15, side: THREE.DoubleSide });
  }, [design.plate]);
  const base = BASES[design.base].color;
  const baseMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: boardColor(base), roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, metalness: design.base === 'gold' ? 0.55 : 0 }), [base, design.base]);
  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => baseMat.dispose(), [baseMat]);
  return (
    <group>
      <mesh material={mat} receiveShadow castShadow>
        <latheGeometry args={[profile, 96]} />
      </mesh>
      <mesh position={[0, 0.16, 0]} material={baseMat} receiveShadow>
        <cylinderGeometry args={[radius + 0.2, radius + 0.2, 0.079, 96]} />
      </mesh>
    </group>
  );
}

function Stand({ stand, color }: { stand: NonNullable<CakeLayout['stand']>; color: string }) {
  return (
    <group>
      <mesh position={[0, FLOOR + (stand.y - 0.08) / 2, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.32, stand.y - 0.08, 32]} />
        <meshPhysicalMaterial color="#b98f45" metalness={0.6} roughness={0.35} />
      </mesh>
      <mesh position={[0, FLOOR + stand.y - 0.045, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[stand.radius, stand.radius, 0.088, 72]} />
        <meshPhysicalMaterial color={boardColor(color)} roughness={0.42} clearcoat={0.5} clearcoatRoughness={0.35} />
      </mesh>
    </group>
  );
}

function textTexture(text: string, dark: boolean) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 288;
  const x = c.getContext('2d')!;
  x.fillStyle = dark ? '#5d0709' : '#f7f0e2';
  x.fillRect(0, 0, 1024, 288);
  x.strokeStyle = '#c9a35b';
  x.lineWidth = 10;
  x.strokeRect(20, 20, 984, 248);
  x.fillStyle = dark ? '#f6e7c6' : '#7d0a0e';
  let size = 120;
  do x.font = `800 ${size}px Montserrat, sans-serif`; while (x.measureText(text).width > 900 && (size -= 4) > 30);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(text, 512, 150);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function Sign({ text, dark, width }: { text: string; dark: boolean; width: number }) {
  const map = useMemo(() => textTexture(text, dark), [text, dark]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh castShadow>
      <boxGeometry args={[width, width * 0.28, 0.05]} />
      {[0, 1, 2, 3].map((i) => <meshStandardMaterial key={i} attach={`material-${i}`} color="#c9a35b" metalness={0.5} roughness={0.4} />)}
      <meshStandardMaterial attach="material-4" map={map} roughness={0.6} />
      <meshStandardMaterial attach="material-5" color={dark ? '#5d0709' : '#f7f0e2'} />
    </mesh>
  );
}

function Decorations({ design, layout }: { design: CakeDesign; layout: CakeLayout }) {
  const on = (id: string) => design.decorations.includes(id);
  // candles and the topper stand on uncovered pieces of the highest layer, never in the air
  const spots = useMemo(() => {
    const open = layout.slots.filter((s) => s.open);
    const high = Math.max(...open.map((s) => s.y));
    return open.filter((s) => s.y > high - 0.01).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  }, [layout]);
  const centre = spots[0];
  const around = useMemo(() => {
    const ring = spots.slice(1).length >= 5 ? spots.slice(1) : spots;
    const far = [...ring].sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z)).slice(0, Math.max(5, Math.min(12, ring.length)));
    const sorted = far.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));
    const n = Math.min(6, sorted.length);
    return Array.from({ length: n }, (_, i) => sorted[Math.floor((i * sorted.length) / n)]);
  }, [spots]);
  const y = FLOOR + centre.y + LAYER - 0.03;
  return (
    <group>
      {on('candles') && around.map((s, i) => (
        <group key={i} position={[s.x, y, s.z]}>
          <mesh position={[0, 0.36, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.05, 0.72, 14]} />
            <meshStandardMaterial color={i % 2 ? '#f5ecd8' : '#a3161a'} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.81, 0]} scale={[1, 1.9, 1]}>
            <sphereGeometry args={[0.05, 12, 10]} />
            <meshBasicMaterial color="#ffc35a" toneMapped={false} />
          </mesh>
        </group>
      ))}
      {on('topper') && (
        <group position={[centre.x, y, centre.z]}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 1.2, 10]} />
            <meshStandardMaterial color="#c9a35b" metalness={0.6} roughness={0.35} />
          </mesh>
          <group position={[0, 1.36, 0.03]}><Sign text={design.theme === 'birthday' ? 'Ad günün mübarək!' : 'Təbriklər!'} dark width={2.5} /></group>
        </group>
      )}
      {on('lettering') && (
        <group position={[0, FLOOR + 0.24, layout.radius + 0.52]} rotation={[-0.62, 0, 0]}>
          <Sign text={design.inscription.trim() || 'Sizin yazınız'} dark={false} width={2.7} />
        </group>
      )}
      {on('ornaments') && Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2 + 0.1).filter((a) => !on('lettering') || Math.abs(a - Math.PI / 2) > 0.45).map((a, i) => (
        <mesh key={i} position={[Math.cos(a) * (layout.radius + 0.5), 0.12 + 0.1, Math.sin(a) * (layout.radius + 0.5)]} castShadow>
          <sphereGeometry args={[0.1, 20, 14]} />
          <meshPhysicalMaterial color={i % 2 ? '#d2aa5c' : '#a3161a'} metalness={i % 2 ? 0.7 : 0.1} roughness={0.25} clearcoat={0.8} />
        </mesh>
      ))}
    </group>
  );
}

const DIR: Record<CakeView, [number, number, number]> = { angle: [0, 0.68, 1], top: [0, 1, 0.012], side: [0, 0.24, 1] };

/** Keeps the whole cake in frame and flies to the chosen view (at once when the device asks for less motion). */
function Camera({ view, zoom, layout, controls }: { view: { id: CakeView; n: number }; zoom: number; layout: CakeLayout; controls: React.MutableRefObject<OrbitImpl | null> }) {
  const { camera, size, invalidate } = useThree();
  const goal = useRef<{ pos: THREE.Vector3 } | null>(null);
  const R = layout.radius + 0.95;
  const middle = (FLOOR + layout.top) * 0.42;
  /** shortest distance from which the plate's rim and the top of the cake are inside the picture, seen along `dir` */
  const fit = useCallback((dir: THREE.Vector3) => {
    const cam = camera as THREE.PerspectiveCamera;
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2), th = tv * (size.width / size.height);
    const z = dir.clone().normalize();
    const x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = z.clone().cross(x);
    let d = 0;
    const p = new THREE.Vector3();
    for (const [r, h] of [[R, 0], [layout.radius * 0.8, FLOOR + layout.top]]) {
      for (let i = 0; i < 24; i++) {
        p.set(Math.cos((i * Math.PI) / 12) * r, h - middle, Math.sin((i * Math.PI) / 12) * r);
        d = Math.max(d, p.dot(z) + Math.abs(p.dot(x)) / th, p.dot(z) + Math.abs(p.dot(y)) / tv);
      }
    }
    return d * 1.05;
  }, [camera, size.width, size.height, R, layout.radius, layout.top, middle]);
  const place = useCallback((dir: THREE.Vector3, k: number, jump: boolean) => {
    const pos = dir.clone().normalize().multiplyScalar(fit(dir) / k).add(new THREE.Vector3(0, middle, 0));
    if (jump || prefersReducedMotion()) {
      camera.position.copy(pos);
      controls.current?.target.set(0, middle, 0);
      controls.current?.update();
      goal.current = null;
    } else goal.current = { pos };
    invalidate();
  }, [camera, controls, fit, invalidate, middle]);
  const first = useRef(true);
  useEffect(() => {
    place(new THREE.Vector3(...DIR[view.id]), 1, first.current);
    first.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, size.width, size.height, Math.round(R * 4)]);
  useEffect(() => {
    if (zoom === 1 && !goal.current) return;
    const dir = camera.position.clone().sub(new THREE.Vector3(0, middle, 0));
    place(dir, zoom, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom]);
  // a finger on the cake always wins over a running flight
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const stop = () => { goal.current = null; };
    c.addEventListener('start', stop);
    return () => c.removeEventListener('start', stop);
  }, [controls]);
  useFrame((_, dt) => {
    const g = goal.current, c = controls.current;
    if (!g || !c) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.05) * 9);
    // move along the sphere so the camera does not cut through the cake
    const t = c.target;
    const from = camera.position.clone().sub(t), to = g.pos.clone().sub(t);
    const len = from.length() + (to.length() - from.length()) * k;
    camera.position.copy(from.normalize().lerp(to.clone().normalize(), k).normalize().multiplyScalar(len).add(t));
    t.y += (middle - t.y) * k;
    c.update();
    if (camera.position.distanceTo(g.pos) < 0.02) goal.current = null;
    invalidate();
  });
  return null;
}

function Wake({ on, dep }: { on: boolean; dep: unknown }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (on) invalidate();
  }, [on, dep, invalidate]);
  return null;
}

export default function CakeScene({ design, layout, pieces, view, zoom, onReady }: { design: CakeDesign; layout: CakeLayout; pieces: CakePiece[]; view: { id: CakeView; n: number }; zoom: number; onReady?: () => void }) {
  const S = renderSettings();
  const controls = useRef<OrbitImpl | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let on = true;
    const upd = () => setVisible(on && document.visibilityState === 'visible');
    const io = new IntersectionObserver(([e]) => { on = e.isIntersecting; upd(); });
    io.observe(el);
    document.addEventListener('visibilitychange', upd);
    return () => { io.disconnect(); document.removeEventListener('visibilitychange', upd); };
  }, []);
  const kinds = useMemo(() => {
    const m = new Map<VisualKind, CakePiece[]>();
    for (const p of pieces) m.set(p.kind, [...(m.get(p.kind) ?? []), p]);
    return [...m];
  }, [pieces]);
  const theme = THEMES[design.theme];
  return (
    <div ref={wrap} className="absolute inset-0">
      <Canvas
        shadows={S.shadows}
        dpr={[1, S.dpr]}
        frameloop={visible ? 'demand' : 'never'}
        camera={{ position: [0, 7, 10], fov: 32, near: 0.5, far: 80 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={(st) => { noShaderChecks(st.gl); st.invalidate(); onReady?.(); }}
      >
        <Wake on={visible} dep={design} />
        <Stage shadows={S.shadows} envIntensity={0.62} />
        <pointLight position={[-5, 4, 4]} intensity={14} distance={16} color={theme.light} />
        <Plate design={design} radius={layout.radius} />
        {kinds.map(([k, list]) => <Rolls key={k} kind={k} pieces={list} />)}
        {layout.stand && <Stand stand={layout.stand} color={BASES[design.base].color} />}
        <Decorations design={design} layout={layout} />
        <ContactShadows key={Math.round(layout.radius * 10)} position={[0, -0.01, 0]} opacity={0.6} scale={18} blur={2.2} far={3} resolution={S.contactRes} frames={1} />
        <OrbitControls ref={controls as never} enablePan={false} minDistance={5} maxDistance={34} minPolarAngle={0.01} maxPolarAngle={1.45} enableDamping={!prefersReducedMotion()} />
        <Camera view={view} zoom={zoom} layout={layout} controls={controls} />
      </Canvas>
    </div>
  );
}
