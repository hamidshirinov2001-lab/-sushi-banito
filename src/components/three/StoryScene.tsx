'use client';
import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { VisualKind } from '@/lib/types';
import { createPiece, ROLL_HEIGHT } from './sushi';
import { realMaterials, grainsOn } from './rolls';
import { SushiBox, FLOOR_Y } from './SushiBox';
import { CinematicLights } from './CinematicLights';
import { getQuality, renderSettings } from './quality';
import { FrameCap, loopMode } from './FrameCap';
import { canvasTexture } from './textures';

const slateMap = () =>
  canvasTexture('story-slate', 512, 512, (c, w, h, r) => {
    c.fillStyle = '#5a5552';
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + r() * 0.05})`;
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, { repeat: [3, 3] });

const avocadoCutMap = () =>
  canvasTexture('story-avocado-cut', 512, 512, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#efe9a8');
    g.addColorStop(0.55, '#cfdc78');
    g.addColorStop(0.86, '#8db640');
    g.addColorStop(0.97, '#3f6d1c');
    g.addColorStop(1, '#22410f');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

type P = React.MutableRefObject<number>;

// ---------------------------------------------------------------- chapter 1: ingredients
function Ingredients({ progress, mobile }: { progress: P; mobile: boolean }) {
  const grp = useRef<THREE.Group>(null);
  const items = useRef<THREE.Group[]>([]);
  const M = realMaterials;
  const avocadoSkin = useMemo(() => new THREE.SphereGeometry(0.55, 48, 32, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 1.35), []);
  const avocadoCut = useMemo(() => new THREE.CircleGeometry(0.55, 64).rotateX(-Math.PI / 2).scale(1, 1, 1.35), []);
  const avocadoCutMat = useMemo(() => new THREE.MeshPhysicalMaterial({ map: avocadoCutMap(), roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.25 }), []);
  const pit = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#7a4a24', roughness: 0.35, clearcoat: 0.8 }), []);
  const ricePile = useMemo(() => new THREE.SphereGeometry(0.62, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), []);
  const bowl = useMemo(() => new THREE.LatheGeometry([0, 0.5, 0.72, 0.8, 0.78].map((x, i) => new THREE.Vector2(x, [0, 0, 0.18, 0.42, 0.44][i])), 64), []);
  const bowlMat = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#101010', roughness: 0.2, clearcoat: 1, side: THREE.DoubleSide }), []);
  const grains = useMemo(() => grainsOn('story-rice', ricePile.clone().translate(0, 0.3, 0), 1600), [ricePile]);
  const nori = useMemo(() => {
    const g = new THREE.PlaneGeometry(1.6, 1.2, 24, 1);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.6) * 0.12);
    g.computeVertexNormals();
    return g;
  }, []);
  const noriMat = useMemo(() => { const m = (M.nori() as THREE.MeshPhysicalMaterial).clone(); m.side = THREE.DoubleSide; return m; }, [M]);
  const cucumberSkin = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#1f4a17', roughness: 0.3, clearcoat: 0.8 }), []);

  // [x, z, arrive order]
  const layout: [number, number][] = [[-0.9, -0.5], [0.6, 0.6], [1.9, -0.6], [3.1, 0.5], [1.4, 1.7], [-0.4, 1.5]];
  useFrame(({ clock }) => {
    const p = progress.current;
    const show = smooth(0.0, 0.08, p) * (1 - smooth(0.24, 0.31, p));
    if (grp.current) grp.current.visible = show > 0.001;
    items.current.forEach((g, i) => {
      if (!g) return;
      const a = smooth(0.01 + i * 0.022, 0.09 + i * 0.022, p);
      const out = smooth(0.24, 0.31, p);
      const [x0, z] = layout[i];
      const x = mobile ? (x0 - 1.1) * 0.75 : x0;
      g.position.set(x * (1 + out * 0.8), 0.15 + (1 - a) * 3 + out * 1.5 + Math.sin(clock.elapsedTime * 0.8 + i) * 0.04, z);
      g.rotation.y = (1 - a) * 2 + Math.sin(clock.elapsedTime * 0.3 + i) * 0.08;
      g.scale.setScalar(Math.max(0.0001, a * (1 - out)));
    });
  });
  const set = (i: number) => (el: THREE.Group | null) => {
    if (el) items.current[i] = el;
  };
  return (
    <group ref={grp}>
      {/* salmon block */}
      <group ref={set(0)}>
        <RoundedBox args={[1.5, 0.55, 0.8]} radius={0.08} smoothness={4} material={M.salmon()} castShadow position={[0, 0.27, 0]} />
      </group>
      {/* avocado half with pit */}
      <group ref={set(1)}>
        <mesh geometry={avocadoSkin} material={M.avocadoSkin()} position={[0, 0.42, 0]} castShadow />
        <mesh geometry={avocadoCut} material={avocadoCutMat} position={[0, 0.421, 0]} />
        <mesh material={pit} position={[0, 0.42, 0.06]} scale={[1, 0.7, 1.1]} castShadow>
          <sphereGeometry args={[0.22, 32, 24, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      {/* cucumber */}
      <group ref={set(2)}>
        <mesh material={cucumberSkin} rotation={[0, 0, Math.PI / 2]} position={[0, 0.28, 0]} castShadow>
          <cylinderGeometry args={[0.27, 0.27, 1.6, 48, 1, true]} />
        </mesh>
        <mesh material={M.cucumber()} rotation={[0, 0, -Math.PI / 2]} position={[0.8, 0.28, 0]}>
          <circleGeometry args={[0.26, 48]} />
        </mesh>
        <mesh material={cucumberSkin} rotation={[0, 0, Math.PI / 2]} position={[-0.8, 0.28, 0]}>
          <circleGeometry args={[0.27, 48]} />
        </mesh>
      </group>
      {/* bowl of sushi rice */}
      <group ref={set(3)}>
        <mesh geometry={bowl} material={bowlMat} castShadow />
        <mesh geometry={ricePile} material={M.rice()} position={[0, 0.3, 0]} />
        {grains && <primitive object={grains} />}
      </group>
      {/* nori sheet */}
      <group ref={set(4)}>
        <mesh geometry={nori} material={noriMat} rotation={[-Math.PI / 2 + 0.25, 0, 0.1]} position={[0, 0.3, 0]} castShadow />
      </group>
      {/* cream cheese */}
      <group ref={set(5)}>
        <RoundedBox args={[0.9, 0.42, 0.6]} radius={0.06} smoothness={4} material={M.cheese()} castShadow position={[0, 0.21, 0]} />
      </group>
    </group>
  );
}

// ---------------------------------------------------------------- chapter 2: the art of sushi (assembly)
function Assembly({ progress }: { progress: P }) {
  const grp = useRef<THREE.Group>(null);
  const pieces = useMemo(() => Array.from({ length: 8 }, () => createPiece('philadelphia')), []);
  const seeds = useMemo(() => pieces.map((_, i) => new THREE.Vector3(Math.sin(i * 2.4) * 4, 2 + Math.cos(i * 1.3) * 2, Math.cos(i * 2.4) * 3)), [pieces]);
  useFrame(({ clock }) => {
    const p = progress.current;
    const vis = smooth(0.25, 0.3, p) * (1 - smooth(0.53, 0.58, p));
    if (grp.current) {
      grp.current.visible = vis > 0.001;
      grp.current.rotation.y = -0.5 + p * 1.2;
    }
    const join = smooth(0.27, 0.41, p); // pieces fly in and form a log
    const cut = smooth(0.42, 0.53, p); // log opens into slices showing the cut
    pieces.forEach((o, i) => {
      const n = pieces.length;
      const x = (i - (n - 1) / 2) * ROLL_HEIGHT * (1 + cut * 0.55);
      const target = new THREE.Vector3(x, 0.9 + cut * Math.sin(i * 0.9 + clock.elapsedTime * 0.6) * 0.06, 0);
      o.position.lerpVectors(seeds[i], target, join);
      // log: roll axis along X (cut faces touching); opening: each slice turns its cut face to the camera
      o.rotation.set(0, 0, Math.PI / 2);
      o.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), cut * (0.9 + (i % 2) * 0.15));
      o.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), (1 - join) * (i + 1));
      o.scale.setScalar(0.95 * (0.3 + 0.7 * join) * vis);
    });
  });
  return (
    <group ref={grp}>
      {pieces.map((o, i) => (
        <primitive key={i} object={o} />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------- chapters 3+4: sets box → final composition
const BOX_KINDS: VisualKind[] = ['philadelphia', 'california', 'hot-crab', 'cheese', 'hot-salmon', 'philadelphia', 'california', 'hot-chicken', 'cheese', 'philadelphia', 'hot-crab', 'california'];
function SetsBox({ progress, mobile }: { progress: P; mobile: boolean }) {
  const grp = useRef<THREE.Group>(null);
  const lid = useRef(1);
  const W = 4.4, D = 3.0;
  const pieces = useMemo(() => BOX_KINDS.map((k) => createPiece(k)), []);
  useFrame(({ clock }) => {
    const p = progress.current;
    const vis = smooth(0.55, 0.62, p);
    const fin = smooth(0.8, 0.92, p);
    lid.current = smooth(0.58, 0.68, p);
    const g = grp.current;
    if (!g) return;
    g.visible = vis > 0.001;
    g.scale.setScalar(Math.max(0.0001, vis * (mobile ? 0.5 : 0.9) * (1 - fin * 0.15)));
    g.rotation.y = clock.elapsedTime * 0.12 * (1 - fin) + (p - 0.55) * 2.2 * (1 - fin) + fin * -0.35;
    g.position.set(fin * (mobile ? 0 : 1.6), (1 - vis) * -2 + (mobile ? 1.5 : 0), mobile ? -0.8 : 0);
  });
  const cols = 4, cx = W / cols, cz = D / 3;
  return (
    <group ref={grp}>
      <SushiBox width={W} depth={D} openRef={lid}>
        {pieces.map((o, i) => (
          <primitive key={i} object={o} position={[-W / 2 + cx * ((i % cols) + 0.5), FLOOR_Y + ROLL_HEIGHT / 2, -D / 2 + cz * (Math.floor(i / cols) + 0.5)]} rotation={[0, i * 1.3, 0]} scale={0.86} />
        ))}
      </SushiBox>
    </group>
  );
}

/** Dark slate serving stone with a soft gold edge */
function Board() {
  const stone = useMemo(() => new THREE.MeshPhysicalMaterial({ map: slateMap(), color: '#2a2725', roughness: 0.62, clearcoat: 0.35, clearcoatRoughness: 0.5 }), []);
  const rim = useMemo(() => new THREE.MeshPhysicalMaterial({ color: '#c9a35b', metalness: 0.8, roughness: 0.35 }), []);
  return (
    <group position={[0, -0.06, 0]}>
      <mesh material={stone} receiveShadow>
        <cylinderGeometry args={[4.6, 4.7, 0.12, 128]} />
      </mesh>
      <mesh material={rim} position={[0, 0.061, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.55, 4.6, 128]} />
      </mesh>
    </group>
  );
}

function Rig({ progress, mobile }: { progress: P; mobile: boolean }) {
  const { camera, pointer } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const look = useMemo(() => new THREE.Vector3(), []);
  // camera keyframes per chapter
  const keys = useMemo(
    () => [
      { at: 0, pos: [0, 5.2, 7.6], look: [0, 0.3, 0] },
      { at: 0.3, pos: [0.5, 3.0, 6.2], look: [0, 0.9, 0] },
      { at: 0.5, pos: [-1.2, 2.2, 4.6], look: [0, 0.9, 0] },
      { at: 0.65, pos: [0, 5.0, 6.6], look: [0, 0.3, 0] },
      { at: 0.9, pos: [0, 4.0, 8.2], look: [mobile ? 0 : 0.6, 0.6, 0] },
    ],
    [mobile]
  );
  useFrame(() => {
    const p = progress.current;
    let a = keys[0], b = keys[keys.length - 1];
    for (let i = 0; i < keys.length - 1; i++) if (p >= keys[i].at && p <= keys[i + 1].at) { a = keys[i]; b = keys[i + 1]; break; }
    const t = smooth(a.at, b.at, p);
    const m = mobile ? 1.35 : 1;
    v.set(...(a.pos as [number, number, number])).lerp(new THREE.Vector3(...(b.pos as [number, number, number])), t).multiplyScalar(m);
    v.x += pointer.x * 0.4;
    v.y += pointer.y * 0.2;
    camera.position.lerp(v, 0.08);
    look.set(...(a.look as [number, number, number])).lerp(new THREE.Vector3(...(b.look as [number, number, number])), t);
    camera.lookAt(look);
  });
  return null;
}

export default function StoryScene({ progress, active, mobile }: { progress: P; active: boolean; mobile: boolean }) {
  const q = getQuality();
  const T = renderSettings(q);
  return (
    <Canvas shadows={T.shadows} dpr={[1, T.dpr]} frameloop={loopMode(active, T.fps)} camera={{ position: [0, 5.2, 7.6], fov: mobile ? 46 : 36 }} gl={{ antialias: q !== 'low', alpha: true }}>
      <FrameCap fps={T.fps} active={active} />
      <fog attach="fog" args={['#0b0909', 12, 26]} />
      <CinematicLights shadows={T.shadows} shadowRes={T.shadowRes} envIntensity={0.55} />
      <Rig progress={progress} mobile={mobile} />
      <Board />
      <Ingredients progress={progress} mobile={mobile} />
      <Assembly progress={progress} />
      <SetsBox progress={progress} mobile={mobile} />
      <ContactShadows position={[0, 0.005, 0]} opacity={0.6} scale={10} blur={2.4} far={3} resolution={T.contactRes} />
    </Canvas>
  );
}
