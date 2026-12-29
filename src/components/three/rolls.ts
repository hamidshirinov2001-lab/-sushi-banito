/*
 * Realistic uramaki rolls (v2). Every piece is real geometry, not a textured cylinder:
 *   • cut face: rice ring with individually instanced grains, a recessed nori band,
 *     and the fillings as extruded solids (cream cheese, cucumber with skin, crab, avocado …)
 *   • outer coat: draped salmon with fat lines, tobiko caviar, cream cheese, tempura crust with crumbs, avocado, nori
 *   • glossy sauce drizzles and seeds on top
 * Detail (grain / caviar / crumb counts) follows the device quality tier.
 */
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { rng } from './textures';
import {
  salmonMap, salmonRough, salmonCut, riceFace, creamCheese, cucumberFlesh, crabFlesh, chickenFlesh, eelFlesh,
  noriMap, crustMap, avocadoMap,
} from './textures2';
import { tier } from './quality';

export const R = 0.5;
export const H = 0.46;

type Coat = 'salmon' | 'tobiko' | 'cheese' | 'crust' | 'avocado' | 'nori';
type Fill = 'cheese' | 'cucumber' | 'crab' | 'avocado' | 'salmon' | 'chicken' | 'eel';
type Topping = 'unagi' | 'spicy' | 'sesame' | 'blackSesame' | 'scallion' | 'tobikoTop';

interface Def {
  coat: Coat;
  fills: Fill[];
  top?: Topping[];
  maki?: boolean;
}

export const ROLL_DEFS: Record<string, Def> = {
  philadelphia: { coat: 'salmon', fills: ['cheese', 'cucumber'] },
  california: { coat: 'tobiko', fills: ['crab', 'avocado', 'cucumber'] },
  cheese: { coat: 'cheese', fills: ['salmon', 'cucumber'], top: ['blackSesame'] },
  'hot-crab': { coat: 'crust', fills: ['crab', 'cheese'], top: ['unagi', 'sesame'] },
  'hot-chicken': { coat: 'crust', fills: ['chicken', 'cheese'], top: ['spicy', 'scallion'] },
  'hot-salmon': { coat: 'crust', fills: ['salmon', 'cheese'], top: ['spicy', 'unagi'] },
  dragon: { coat: 'avocado', fills: ['eel', 'cheese', 'cucumber'], top: ['unagi', 'sesame'] },
  maki: { coat: 'nori', fills: ['salmon'], maki: true },
};

// ------------------------------------------------------------------ caches
const G = new Map<string, THREE.BufferGeometry>();
const MT = new Map<string, THREE.Material>();
const geo = (k: string, f: () => THREE.BufferGeometry) => G.get(k) ?? (G.set(k, f()), G.get(k)!);
const mat = <T extends THREE.Material>(k: string, f: () => T) => (MT.get(k) as T) ?? (MT.set(k, f()), MT.get(k) as T);
const phys = (k: string, p: THREE.MeshPhysicalMaterialParameters) => mat(k, () => new THREE.MeshPhysicalMaterial(p));

const MAT = {
  rice: () => phys('r2-rice', { map: riceFace(), roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color('#fff6e6'), color: '#ddd6c8' }),
  grain: () => phys('r2-grain', { color: '#e9e3d6', roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color('#fff8ec'), envMapIntensity: 0.6 }),
  nori: () => phys('r2-nori', { map: noriMap(), roughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color('#3f5a36'), clearcoat: 0.2, clearcoatRoughness: 0.6 }),
  noriBand: () => phys('r2-nori-band', { color: '#121a11', roughness: 0.7 }),
  salmon: () => phys('r2-salmon', { map: salmonMap(), roughnessMap: salmonRough(), roughness: 0.55, clearcoat: 0.85, clearcoatRoughness: 0.22, sheen: 0.35, sheenColor: new THREE.Color('#ffd0b0') }),
  salmonCut: () => phys('r2-salmon-cut', { map: salmonCut(), roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.3 }),
  cheese: () => phys('r2-cheese', { map: creamCheese(), roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') }),
  cheeseSide: () => phys('r2-cheese-side', { color: '#eee6d4', roughness: 0.6 }),
  cucumber: () => phys('r2-cucumber', { map: cucumberFlesh(), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
  cucumberSkin: () => phys('r2-cucumber-skin', { color: '#1f4a17', roughness: 0.35, clearcoat: 0.7 }),
  crab: () => phys('r2-crab', { map: crabFlesh(), roughness: 0.45, clearcoat: 0.2 }),
  crabSkin: () => phys('r2-crab-skin', { color: '#e0412a', roughness: 0.4, clearcoat: 0.4 }),
  avocado: () => phys('r2-avocado', { color: '#c6d670', roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.3 }),
  avocadoSkin: () => phys('r2-avocado-skin', { color: '#3c6a1d', roughness: 0.35, clearcoat: 0.5 }),
  avocadoCoat: () => phys('r2-avocado-coat', { map: avocadoMap(), roughness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
  chicken: () => phys('r2-chicken', { map: chickenFlesh(), roughness: 0.6 }),
  eel: () => phys('r2-eel', { map: eelFlesh(), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }),
  crust: () => phys('r2-crust', { map: crustMap(), roughness: 0.72, clearcoat: 0.18, clearcoatRoughness: 0.6 }),
  crumb: () => phys('r2-crumb', { color: '#ffffff', roughness: 0.7, clearcoat: 0.15 }),
  tobiko: () => phys('r2-tobiko', { color: '#ffffff', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, emissive: new THREE.Color('#5a1200'), emissiveIntensity: 0.25, envMapIntensity: 0.7 }),
  unagi: () => phys('r2-unagi', { color: '#3b1b0b', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.04 }),
  spicy: () => phys('r2-spicy', { color: '#f2783a', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 }),
  sesame: () => phys('r2-sesame', { color: '#efdfb8', roughness: 0.5, clearcoat: 0.3 }),
  blackSesame: () => phys('r2-sesame-b', { color: '#191511', roughness: 0.4, clearcoat: 0.4 }),
  scallion: () => phys('r2-scallion', { color: '#68a838', roughness: 0.38, clearcoat: 0.6, side: THREE.DoubleSide }),
};

// ------------------------------------------------------------------ helpers
function wobbleRadius(a: number, seed: number, amount: number) {
  return 1 + amount * (Math.sin(a * 2 + seed) * 0.5 + Math.sin(a * 3 + seed * 1.7) * 0.32 + Math.sin(a * 5 + seed * 2.3) * 0.18);
}

/** Open side tube with organic silhouette and optional per-coat relief. */
function sideGeometry(kind: string, coat: Coat, seed: number) {
  return geo(`r2-side-${kind}`, () => {
    const g = new THREE.CylinderGeometry(R, R, H, 120, 10, true);
    const p = g.attributes.position as THREE.BufferAttribute;
    const r = rng(seed * 31 + 7);
    const noise = Array.from({ length: 997 }, () => r());
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      let k = wobbleRadius(a, seed, 0.03);
      const e = Math.abs(y) / (H / 2);
      if (e > 0.82) k *= 1 - (e - 0.82) * 0.16; // softly rounded cut edge
      if (coat === 'salmon') {
        // three overlapping salmon slices: sawtooth step at each slice edge
        const s = ((a + Math.PI) / (Math.PI * 2)) * 3 + seed * 0.1;
        k += 0.022 * (s - Math.floor(s)) - 0.011;
      }
      if (coat === 'crust') k += (noise[i % noise.length] - 0.5) * 0.06;
      if (coat === 'avocado') {
        const s = ((a + Math.PI) / (Math.PI * 2)) * 6;
        k += 0.015 * (s - Math.floor(s));
      }
      p.setXYZ(i, x * k, y, z * k * 0.97);
    }
    g.computeVertexNormals();
    return g;
  });
}

const sideMaterial: Record<Coat, () => THREE.Material> = {
  salmon: MAT.salmon,
  tobiko: MAT.rice,
  cheese: MAT.cheese,
  crust: MAT.crust,
  avocado: MAT.avocadoCoat,
  nori: MAT.nori,
};
const coatCutMaterial: Record<Coat, () => THREE.Material> = {
  salmon: MAT.salmonCut,
  tobiko: MAT.rice,
  cheese: MAT.cheese,
  crust: MAT.crust,
  avocado: MAT.avocado,
  nori: MAT.noriBand,
};
const COAT_T: Record<Coat, number> = { salmon: 0.05, tobiko: 0.0, cheese: 0.045, crust: 0.055, avocado: 0.05, nori: 0.014 };

/** Ring in the XZ plane following the roll's wobble */
function ring(key: string, r0: number, r1: number, seed: number, wob = true) {
  return geo(`r2-ring-${key}-${r0.toFixed(3)}-${r1.toFixed(3)}`, () => {
    const g = new THREE.RingGeometry(r0, r1, 120, 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const k = wob ? wobbleRadius(Math.atan2(-y, x), seed, 0.03) : 1;
      p.setXYZ(i, x * k, y * k * 0.97, 0);
    }
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    return g;
  });
}

/** Smooth irregular closed shape (in the cut plane) */
function blobShape(cx: number, cy: number, rx: number, ry: number, rot: number, seed: number) {
  const r = rng(seed);
  const n = 28;
  const ph = [r() * 6, r() * 6];
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + 0.08 * Math.sin(a * 3 + ph[0]) + 0.05 * Math.sin(a * 5 + ph[1]);
    const x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
    pts.push(new THREE.Vector2(cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)));
  }
  return new THREE.Shape(pts);
}
function rectShape(cx: number, cy: number, w: number, h: number, rot: number, round = 0.012) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2, c = Math.cos(rot), sn = Math.sin(rot);
  const P = (x: number, y: number) => new THREE.Vector2(cx + x * c - y * sn, cy + x * sn + y * c);
  const pts = [P(-hw + round, -hh), P(hw - round, -hh), P(hw, -hh + round), P(hw, hh - round), P(hw - round, hh), P(-hw + round, hh), P(-hw, hh - round), P(-hw, -hh + round)];
  s.setFromPoints(pts);
  return s;
}
function crescentShape(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const pts: THREE.Vector2[] = [];
  const n = 18;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push(new THREE.Vector2(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)); }
  for (let i = n; i >= 0; i--) { const a = a0 + ((a1 - a0) * i) / n; pts.push(new THREE.Vector2(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)); }
  return new THREE.Shape(pts);
}

/** Extrude a cut-plane shape through the roll height. Shape y → -Z, extrusion → +Y. */
function solid(key: string, shape: () => THREE.Shape, depth: number, bevel = 0.006) {
  return geo(`r2-solid-${key}`, () => {
    const g = new THREE.ExtrudeGeometry(shape(), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
    g.translate(0, 0, -depth / 2);
    g.rotateX(-Math.PI / 2);
    return g;
  });
}

/** Fillings laid out inside the nori band (radius ri). Returns meshes centred on the roll axis. */
function fillings(kind: string, fills: Fill[], ri: number) {
  const out: THREE.Mesh[] = [];
  const d = H - 0.004; // caps sit just proud of the rice so the cut face reads as layered
  const layouts: Record<number, [number, number, number][]> = {
    1: [[0, 0, 0]],
    2: [[-0.06, 0.03, 0.25], [0.1, -0.075, -0.35]],
    3: [[-0.03, 0.095, 0.08], [0.02, 0.02, -0.4], [0.06, -0.105, 0.1]],
  };
  const L = layouts[Math.min(3, fills.length)];
  fills.forEach((f, i) => {
    const [x, y, rot] = L[i];
    const k = `${kind}-${f}-${i}`;
    const scale = fills.length === 1 ? 1.35 : fills.length === 2 ? 1.6 : 1.45;
    if (f === 'cheese') {
      out.push(new THREE.Mesh(solid(k, () => blobShape(x, y, 0.085 * scale, 0.066 * scale, rot, i + 3), d), [MAT.cheese(), MAT.cheeseSide()]));
    } else if (f === 'salmon') {
      out.push(new THREE.Mesh(solid(k, () => rectShape(x, y, 0.13 * scale, 0.085 * scale, rot), d), [MAT.salmonCut(), MAT.salmon()]));
    } else if (f === 'cucumber') {
      out.push(new THREE.Mesh(solid(k, () => rectShape(x, y, 0.085 * scale, 0.06 * scale, rot), d), [MAT.cucumber(), MAT.cucumberSkin()]));
      // dark skin strip on one long edge
      const c = Math.cos(rot), s = Math.sin(rot);
      out.push(new THREE.Mesh(solid(k + 'skin', () => rectShape(x - 0.031 * scale * s, y + 0.031 * scale * c, 0.088 * scale, 0.012, rot, 0.004), d + 0.002, 0.003), [MAT.cucumberSkin(), MAT.cucumberSkin()]));
    } else if (f === 'crab') {
      out.push(new THREE.Mesh(solid(k, () => rectShape(x, y, 0.13 * scale, 0.055 * scale, rot), d), [MAT.crab(), MAT.crab()]));
      const c = Math.cos(rot), s = Math.sin(rot);
      out.push(new THREE.Mesh(solid(k + 'red', () => rectShape(x - 0.03 * scale * s, y + 0.03 * scale * c, 0.13 * scale, 0.014, rot, 0.004), d + 0.002, 0.003), [MAT.crabSkin(), MAT.crabSkin()]));
    } else if (f === 'avocado') {
      out.push(new THREE.Mesh(solid(k, () => crescentShape(x - 0.04, y - 0.1, 0.06, 0.15, 0.5 + rot, 2.0 + rot), d), [MAT.avocado(), MAT.avocadoSkin()]));
      out.push(new THREE.Mesh(solid(k + 'skin', () => crescentShape(x - 0.04, y - 0.1, 0.15, 0.163, 0.5 + rot, 2.0 + rot), d + 0.002, 0.003), [MAT.avocadoSkin(), MAT.avocadoSkin()]));
    } else if (f === 'chicken') {
      out.push(new THREE.Mesh(solid(k, () => blobShape(x, y, 0.09 * scale, 0.062 * scale, rot, i + 11), d), [MAT.chicken(), MAT.chicken()]));
    } else if (f === 'eel') {
      out.push(new THREE.Mesh(solid(k, () => rectShape(x, y, 0.12 * scale, 0.07 * scale, rot), d), [MAT.eel(), MAT.eel()]));
    }
  });
  out.forEach((m) => {
    m.castShadow = false;
    m.receiveShadow = true;
  });
  return out;
}

// ------------------------------------------------------------------ instanced detail
const grainGeo = () => geo('r2-grain', () => new THREE.IcosahedronGeometry(1, 1).scale(0.029, 0.012, 0.0135));
const eggGeo = () => geo('r2-egg', () => new THREE.IcosahedronGeometry(0.02, 1));
const crumbGeo = () => geo('r2-crumb', () => {
  const g = new THREE.IcosahedronGeometry(0.026, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  const r = rng(91);
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.6 + r() * 0.8), p.getY(i) * (0.3 + r() * 0.35), p.getZ(i) * (0.6 + r() * 0.8));
  g.computeVertexNormals();
  return g;
});
const seedGeo = () => geo('r2-seed', () => new THREE.SphereGeometry(0.0125, 8, 6).scale(1.7, 0.5, 1));

const instCache = new Map<string, { m: Float32Array; c: Float32Array; n: number }>();

/** Grains lying on the rice ring of the cut face (y = 0 plane) */
function grainsOnRing(key: string, r0: number, r1: number, count: number, seed: number) {
  const k = `g-${key}-${count}`;
  let hit = instCache.get(k);
  if (!hit) {
    const r = rng(seed);
    const m = new Float32Array(count * 16), c = new Float32Array(count * 3);
    const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const rad = Math.sqrt(r0 * r0 + r() * (r1 * r1 - r0 * r0));
      const k2 = wobbleRadius(a, seed % 7, 0.03);
      v.set(Math.cos(a) * rad * k2, 0.004 + r() * 0.012, Math.sin(a) * rad * k2 * 0.97);
      e.set((r() - 0.5) * 0.5, r() * Math.PI, (r() - 0.5) * 0.5);
      const sc = 0.8 + r() * 0.45;
      M4.compose(v, q.setFromEuler(e), s.set(sc, sc, sc)).toArray(m, i * 16);
      col.setHSL(0.11, 0.2 + r() * 0.15, 0.9 + r() * 0.08).toArray(c, i * 3);
    }
    hit = { m, c, n: count };
    instCache.set(k, hit);
  }
  return hit;
}

/** Instances scattered over the outside of a mesh, oriented to its surface */
function scatter(key: string, surface: THREE.BufferGeometry, count: number, seed: number, palette: [number, number, number][], align: 'normal' | 'random', lift = 0) {
  const k = `s-${key}-${count}`;
  let hit = instCache.get(k);
  if (!hit) {
    const sampler = (new MeshSurfaceSampler(new THREE.Mesh(surface)) as MeshSurfaceSampler & { setRandomGenerator: (f: () => number) => MeshSurfaceSampler }).setRandomGenerator(rng(seed)).build();
    const r = rng(seed + 1);
    const m = new Float32Array(count * 16), c = new Float32Array(count * 3);
    const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), n = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      sampler.sample(v, n);
      v.addScaledVector(n, lift);
      if (align === 'normal') q.setFromUnitVectors(up, n).multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI * 2));
      else q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      const sc = 0.75 + r() * 0.55;
      M4.compose(v, q, s.set(sc, sc, sc)).toArray(m, i * 16);
      const p = palette[Math.floor(r() * palette.length)];
      col.setHSL(p[0], p[1], p[2] + (r() - 0.5) * 0.06).toArray(c, i * 3);
    }
    hit = { m, c, n: count };
    instCache.set(k, hit);
  }
  return hit;
}

function instanced(g: THREE.BufferGeometry, m: THREE.Material, data: { m: Float32Array; c: Float32Array; n: number }) {
  const im = new THREE.InstancedMesh(g, m, data.n);
  im.instanceMatrix.array.set(data.m);
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(data.c), 3);
  im.instanceMatrix.needsUpdate = true;
  im.castShadow = false;
  im.receiveShadow = true;
  im.computeBoundingSphere();
  return im;
}

function drizzle(key: string, m: THREE.Material, seed: number, width = 0.4, radius = 0.03) {
  const g = geo(`r2-drizzle-${key}`, () => {
    const r = rng(seed);
    const pts: THREE.Vector3[] = [];
    const n = 6;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(new THREE.Vector3(-width + t * width * 2 + (r() - 0.5) * 0.05, 0.01 * Math.sin(i * 1.7), (i % 2 ? 1 : -1) * (0.12 + r() * 0.16)));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.6), 140, radius, 12, false);
    tube.scale(1, 0.55, 1); // sauce settles flat
    return tube;
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = true;
  return mesh;
}

function scallions(count: number, seed: number) {
  const g = geo('r2-scallion', () => new THREE.TorusGeometry(0.03, 0.009, 6, 14));
  const grp = new THREE.Group();
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const s = new THREE.Mesh(g, MAT.scallion());
    const a = r() * 6.28, d = Math.sqrt(r()) * 0.3;
    s.position.set(Math.cos(a) * d, 0.02, Math.sin(a) * d);
    s.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.6, 0, r() * 3);
    grp.add(s);
  }
  return grp;
}

// ------------------------------------------------------------------ roll
/** `lite`: without grains and crumbs and without the hidden lower face, for scenes with a hundred pieces at once. */
export function createRealRoll(kind: string, lite = false): THREE.Group {
  const def = ROLL_DEFS[kind];
  const T = lite ? { ...tier(), grains: 0, crumbs: 0 } : tier();
  const seed = [...kind].reduce((h, c) => h + c.charCodeAt(0), 0) % 97;
  const grp = new THREE.Group();

  const coatT = COAT_T[def.coat];
  const riceOuter = R - coatT;
  const noriR = def.maki ? 0.15 : 0.215;
  const noriW = 0.02;

  // --- side
  const sideG = sideGeometry(kind, def.coat, seed);
  const side = new THREE.Mesh(sideG, sideMaterial[def.coat]());
  side.castShadow = true;
  side.receiveShadow = true;
  grp.add(side);

  // --- outer detail
  if (def.coat === 'tobiko') {
    const n = lite ? 0 : Math.round(2200 * Math.max(T.grains, 0.5)) || 0;
    if (n) grp.add(instanced(eggGeo(), MAT.tobiko(), scatter(`tobiko-${kind}`, sideG, n, seed + 5, [[0.035, 0.95, 0.42], [0.03, 0.9, 0.36], [0.045, 1, 0.47]], 'random', 0.006)));
    else side.material = phys('r2-tobiko-flat', { color: '#f2702a', roughness: 0.25, clearcoat: 0.8 });
  }
  if (def.coat === 'crust') {
    const n = Math.round(700 * T.crumbs);
    if (n) grp.add(instanced(crumbGeo(), MAT.crumb(), scatter(`crumb-${kind}`, sideG, n, seed + 9, [[0.085, 0.8, 0.5], [0.075, 0.85, 0.4], [0.095, 0.75, 0.58]], 'normal', 0.002)));
  }

  // --- cut faces (top and mirrored bottom)
  const face = new THREE.Group();
  if (coatT > 0) {
    const cm = new THREE.Mesh(ring(`${kind}-coat`, riceOuter - 0.002, R, seed), coatCutMaterial[def.coat]());
    cm.position.y = 0.001;
    face.add(cm);
  }
  const riceRing = new THREE.Mesh(ring(`${kind}-rice`, noriR + noriW, riceOuter, seed), MAT.rice());
  face.add(riceRing);
  const nori = new THREE.Mesh(ring(`${kind}-nori`, noriR, noriR + noriW, seed), MAT.noriBand());
  nori.position.y = -0.006;
  face.add(nori);
  const core = new THREE.Mesh(geo(`r2-core-${kind}`, () => new THREE.CircleGeometry(noriR + 0.001, 48).rotateX(-Math.PI / 2)), MAT.rice());
  core.position.y = -0.01;
  face.add(core);
  const gCount = Math.round(520 * T.grains);
  if (gCount) face.add(instanced(grainGeo(), MAT.grain(), grainsOnRing(kind, noriR + noriW + 0.01, riceOuter - 0.012, gCount, seed + 2)));
  face.position.y = H / 2;
  face.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).receiveShadow = true; });
  grp.add(face);
  if (!lite) {
    const bottom = face.clone();
    bottom.rotation.x = Math.PI;
    bottom.position.y = -H / 2;
    grp.add(bottom);
  }

  // --- fillings (solid through the roll; their caps sit just proud of the rice)
  for (const f of fillings(kind, def.fills, noriR)) grp.add(f);

  // --- toppings on the upper cut face
  const top = new THREE.Group();
  top.position.y = H / 2 + 0.012;
  for (const t of def.top ?? []) {
    if (t === 'unagi') top.add(drizzle(`unagi-${kind}`, MAT.unagi(), seed + 3, 0.34, 0.022));
    if (t === 'spicy') { const d = drizzle(`spicy-${kind}`, MAT.spicy(), seed + 8, 0.34, 0.026); d.rotation.y = 1.2; d.position.y = 0.008; top.add(d); }
    if (t === 'sesame' || t === 'blackSesame') {
      const n = T.grains ? 40 : 16;
      const data = grainsOnRing(`${kind}-${t}`, 0.05, 0.4, n, seed + 13);
      const im = instanced(seedGeo(), t === 'sesame' ? MAT.sesame() : MAT.blackSesame(), { ...data, c: new Float32Array(n * 3).fill(1) });
      im.position.y = 0.02;
      top.add(im);
    }
    if (t === 'scallion') top.add(scallions(T.grains ? 9 : 5, seed));
  }
  grp.add(top);

  grp.userData.height = H;
  return grp;
}

/** Panko crumbs for other fried items (shrimp tempura, snacks) */
export function crumbsOn(key: string, surface: THREE.BufferGeometry, count: number) {
  const n = Math.round(count * tier().crumbs);
  if (!n) return null;
  return instanced(crumbGeo(), MAT.crumb(), scatter(`crumbs-${key}`, surface, n, 77, [[0.09, 0.72, 0.58], [0.08, 0.75, 0.46], [0.1, 0.65, 0.7]], 'normal', 0.003));
}

/** Instanced rice grains over any rice surface (burger bun, nigiri) */
export function grainsOn(key: string, surface: THREE.BufferGeometry, count: number) {
  const n = Math.round(count * tier().grains);
  if (!n) return null;
  return instanced(grainGeo(), MAT.grain(), scatter(`grains-${key}`, surface, n, 55, [[0.11, 0.25, 0.92], [0.1, 0.2, 0.88]], 'normal', 0.004));
}

export const realMaterials = MAT;
