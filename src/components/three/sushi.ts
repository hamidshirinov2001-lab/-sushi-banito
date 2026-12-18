/* Procedural 3D sushi models built with three.js. Shared geometries/materials are cached per kind. */
import * as THREE from 'three';
import type { VisualKind } from '@/lib/types';
import {
  riceSide, riceBump, salmonSide, tobikoSide, cheeseSide, crustSide, crustBump, noriSide, avocadoSide,
  capTexture, canLabel, woodTexture, rng,
} from './textures';
import { createRealRoll, crumbsOn, grainsOn, realMaterials } from './rolls';

export const ROLL_RADIUS = 0.5;
export const ROLL_HEIGHT = 0.46;

const geoCache = new Map<string, THREE.BufferGeometry>();
const matCache = new Map<string, THREE.Material>();

function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) { g = make(); geoCache.set(key, g); }
  return g;
}
function mat<T extends THREE.Material>(key: string, make: () => T): T {
  let m = matCache.get(key) as T | undefined;
  if (!m) { m = make(); matCache.set(key, m); }
  return m;
}

/** Organic roll body: cylinder with gently irregular silhouette */
function rollGeometry(key: string, radius: number, height: number, wobble: number, rough = 0) {
  return geo(`roll-${key}`, () => {
    const g = new THREE.CylinderGeometry(radius, radius, height, 72, rough ? 10 : 3);
    const p = g.attributes.position as THREE.BufferAttribute;
    const r = rng(key.length * 97 + 13);
    const ph = [r() * 6, r() * 6, r() * 6];
    const bumps = Array.from({ length: 4000 }, () => r());
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const rad = Math.hypot(x, z);
      if (rad < 1e-4) continue;
      const a = Math.atan2(z, x);
      let k = 1 + wobble * (Math.sin(a * 2 + ph[0]) * 0.5 + Math.sin(a * 3 + ph[1]) * 0.35 + Math.sin(a * 5 + ph[2]) * 0.15);
      // softly rounded top/bottom edge
      const edge = Math.abs(y) / (height / 2);
      if (Math.abs(rad - radius) < 1e-3 && edge > 0.85) k *= 1 - (edge - 0.85) * 0.25;
      if (rough && Math.abs(rad - radius) < 1e-3) k += (bumps[i % bumps.length] - 0.5) * rough;
      p.setX(i, x * k);
      p.setZ(i, z * k * 0.97);
    }
    g.computeVertexNormals();
    return g;
  });
}

const std = (key: string, params: THREE.MeshPhysicalMaterialParameters) => mat(key, () => new THREE.MeshPhysicalMaterial(params));

const M = {
  rice: () => std('rice', { map: riceSide(), bumpMap: riceBump(), bumpScale: 2.2, roughness: 0.78, sheen: 0.4, sheenColor: new THREE.Color('#fff8ea') }),
  salmon: () => std('salmon', { map: salmonSide(), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
  tobiko: () => std('tobiko', { map: tobikoSide(), bumpMap: riceBump(), bumpScale: 1.5, roughness: 0.4, clearcoat: 0.5 }),
  cheese: () => std('cheese', { map: cheeseSide(), roughness: 0.55, clearcoat: 0.2 }),
  crust: () => std('crust', { map: crustSide(), bumpMap: crustBump(), bumpScale: 4, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5 }),
  nori: () => std('nori', { map: noriSide(), roughness: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#3e5a3a'), clearcoat: 0.15 }),
  avocado: () => std('avocado', { map: avocadoSide(), roughness: 0.35, clearcoat: 0.6 }),
  unagi: () => std('unagi', { color: '#3a1a0a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }),
  spicy: () => std('spicy', { color: '#f07a3a', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
  mayo: () => std('mayo', { color: '#f7efdc', roughness: 0.3, clearcoat: 0.8 }),
  sesame: () => std('sesame', { color: '#efe0bd', roughness: 0.6 }),
  sesameBlack: () => std('sesame-b', { color: '#1a1714', roughness: 0.5 }),
  scallion: () => std('scallion', { color: '#5f9a2e', roughness: 0.45, clearcoat: 0.4 }),
  shell: () => std('shell', { color: '#e8452a', roughness: 0.35, clearcoat: 0.6 }),
  ceramic: () => std('ceramic', { color: '#141414', roughness: 0.18, clearcoat: 1 }),
  ceramicWhite: () => std('ceramic-w', { color: '#f2eee6', roughness: 0.2, clearcoat: 1 }),
  soy: () => std('soy', { color: '#1d0d04', roughness: 0.05, clearcoat: 1, metalness: 0.1 }),
  wasabi: () => std('wasabi', { color: '#8cb23a', roughness: 0.85 }),
  ginger: () => std('ginger', { color: '#f3a59c', roughness: 0.35, clearcoat: 0.6, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color('#ffd7cf') }),
  metal: () => std('metal', { color: '#c8c8c8', metalness: 1, roughness: 0.25 }),
  board: () => std('board', { map: woodTexture('board', '#a8784c'), roughness: 0.55, clearcoat: 0.3 }),
};

const capMat = (kind: string, outer: Parameters<typeof capTexture>[1], fills: Parameters<typeof capTexture>[2], maki = false) =>
  std(`cap-${kind}`, { map: capTexture(kind, outer, fills, maki), roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.3 });

function enableShadows(o: THREE.Object3D) {
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) { c.castShadow = true; c.receiveShadow = true; }
  });
  return o;
}

function drizzle(key: string, material: THREE.Material, y: number, seed = 1, width = 0.42) {
  const g = geo(`drizzle-${key}`, () => {
    const r = rng(seed);
    const pts: THREE.Vector3[] = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      pts.push(new THREE.Vector3(-width + t * width * 2, 0.015 * Math.sin(i), (i % 2 ? 1 : -1) * (0.22 + r() * 0.12)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.028, 10, false);
  });
  const m = new THREE.Mesh(g, material);
  m.position.y = y;
  return m;
}

function sprinkles(count: number, material: THREE.Material, y: number, seed: number, radius = 0.38, size = 0.022) {
  const g = geo(`seed-${size}`, () => new THREE.SphereGeometry(size, 8, 6).scale(1.6, 0.6, 1));
  const inst = new THREE.InstancedMesh(g, material, count);
  const r = rng(seed);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    m4.compose(
      new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * 6, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    inst.setMatrixAt(i, m4);
  }
  inst.castShadow = true;
  return inst;
}

// --------------------------------------------------------------------------------- rolls
interface RollSpec {
  side: () => THREE.Material;
  outer: Parameters<typeof capTexture>[1];
  fills: Parameters<typeof capTexture>[2];
  rough?: number;
  radius?: number;
  height?: number;
  maki?: boolean;
  topping?: (grp: THREE.Group, h: number) => void;
}

const ROLLS: Record<string, RollSpec> = {
  philadelphia: { side: M.salmon, outer: 'salmon', fills: ['cheese', 'cucumber'] },
  california: { side: M.tobiko, outer: 'tobiko', fills: ['crab', 'avocado', 'cucumber'] },
  cheese: {
    side: M.cheese, outer: 'cheese', fills: ['salmon', 'cucumber'],
    topping: (g, h) => g.add(sprinkles(10, M.sesameBlack(), h / 2 + 0.01, 7, 0.3)),
  },
  'hot-crab': {
    side: M.crust, outer: 'crust', fills: ['crab', 'cheese'], rough: 0.05,
    topping: (g, h) => { g.add(drizzle('unagi', M.unagi(), h / 2 + 0.02, 3)); g.add(sprinkles(16, M.sesame(), h / 2 + 0.015, 9)); },
  },
  'hot-chicken': {
    side: M.crust, outer: 'crust', fills: ['chicken', 'cheese'], rough: 0.05,
    topping: (g, h) => { g.add(drizzle('spicy', M.spicy(), h / 2 + 0.02, 5)); g.add(sprinkles(8, M.scallion(), h / 2 + 0.02, 4, 0.32, 0.03)); },
  },
  'hot-salmon': {
    side: M.crust, outer: 'crust', fills: ['salmon', 'cheese'], rough: 0.05,
    topping: (g, h) => { g.add(drizzle('spicy2', M.spicy(), h / 2 + 0.02, 11)); g.add(drizzle('unagi2', M.unagi(), h / 2 + 0.035, 21, 0.3)); },
  },
  dragon: {
    side: M.avocado, outer: 'avocado', fills: ['eel', 'cheese', 'cucumber'],
    topping: (g, h) => { g.add(drizzle('unagi3', M.unagi(), h / 2 + 0.02, 17)); g.add(sprinkles(14, M.sesame(), h / 2 + 0.015, 2)); },
  },
  maki: { side: M.nori, outer: 'nori', fills: ['salmon'], radius: 0.34, height: 0.5, maki: true },
};

function createRoll(kind: string) {
  return createRealRoll(kind);
}
export function createLegacyRoll(kind: string) {
  const s = ROLLS[kind];
  const radius = s.radius ?? ROLL_RADIUS;
  const height = s.height ?? ROLL_HEIGHT;
  const grp = new THREE.Group();
  const cap = capMat(kind, s.outer, s.fills, s.maki);
  const body = new THREE.Mesh(rollGeometry(kind, radius, height, 0.035, s.rough ?? 0), [s.side(), cap, cap]);
  grp.add(body);
  s.topping?.(grp, height);
  grp.userData.height = height;
  return grp;
}

// --------------------------------------------------------------------------------- other items
function createShrimp() {
  const grp = new THREE.Group();
  const g = geo('shrimp', () => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.85, 0, 0.05), new THREE.Vector3(-0.35, 0.06, 0.18), new THREE.Vector3(0.25, 0.08, 0.12), new THREE.Vector3(0.7, 0.04, -0.12),
    ]);
    const ts = 80, rs = 20;
    const tube = new THREE.TubeGeometry(curve, ts, 0.22, rs, false);
    const p = tube.attributes.position as THREE.BufferAttribute;
    const r = rng(42);
    for (let i = 0; i <= ts; i++) {
      const t = i / ts;
      const c = curve.getPointAt(t);
      const scale = (t < 0.12 ? 0.55 + (t / 0.12) * 0.45 : t > 0.8 ? 1 - ((t - 0.8) / 0.2) * 0.62 : 1) * (1 + 0.04 * Math.sin(t * 40));
      for (let j = 0; j <= rs; j++) {
        const idx = i * (rs + 1) + j;
        const v = new THREE.Vector3(p.getX(idx), p.getY(idx), p.getZ(idx)).sub(c);
        v.multiplyScalar(scale * (1 + (r() - 0.5) * 0.12));
        v.y *= 0.82;
        p.setXYZ(idx, c.x + v.x, c.y + v.y, c.z + v.z);
      }
    }
    tube.computeVertexNormals();
    return tube;
  });
  grp.add(new THREE.Mesh(g, M.crust()));
  const crumbs = crumbsOn('shrimp', g, 900);
  if (crumbs) grp.add(crumbs);
  const capG = geo('shrimp-cap', () => new THREE.SphereGeometry(0.12, 16, 12));
  const head = new THREE.Mesh(capG, M.crust());
  head.position.set(-0.85, 0, 0.05);
  grp.add(head);
  const tailG = geo('shrimp-tail', () => new THREE.ConeGeometry(0.11, 0.34, 12).scale(1, 1, 0.3));
  [-0.45, 0.45].forEach((a) => {
    const t = new THREE.Mesh(tailG, M.shell());
    t.position.set(0.86, 0.06, -0.2);
    t.rotation.set(0, 0, -Math.PI / 2 + a * 0.6);
    t.rotateX(a);
    grp.add(t);
  });
  grp.position.y = 0.2;
  const wrap = new THREE.Group();
  wrap.add(grp);
  wrap.userData.height = 0.4;
  return wrap;
}

function createBurger() {
  const grp = new THREE.Group();
  const bottom = new THREE.Mesh(rollGeometry('bun', 0.75, 0.26, 0.02), [M.rice(), capMat('bun', 'rice', []), capMat('bun', 'rice', [])]);
  bottom.position.y = 0.13;
  const layers: [number, THREE.Material, number][] = [
    [0.73, M.avocado(), 0.1], [0.76, M.salmon(), 0.14], [0.7, M.cheese(), 0.07],
  ];
  let y = 0.26;
  layers.forEach(([r, m, h], i) => {
    const l = new THREE.Mesh(geo(`layer-${i}`, () => new THREE.CylinderGeometry(r, r * 0.98, h, 48)), m);
    l.position.y = y + h / 2;
    y += h;
    grp.add(l);
  });
  const dome = new THREE.Mesh(geo('dome', () => new THREE.SphereGeometry(0.75, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.48, 1)), M.rice());
  dome.position.y = y;
  grp.add(bottom, dome, sprinkles(30, M.sesame(), y + 0.3, 31, 0.4));
  const domeGrains = grainsOn('burger-dome', (dome.geometry as THREE.BufferGeometry).clone().translate(0, y, 0), 700);
  if (domeGrains) grp.add(domeGrains);
  grp.userData.height = y + 0.36;
  return grp;
}

function createDrink() {
  const grp = new THREE.Group();
  const body = new THREE.Mesh(geo('can', () => new THREE.CylinderGeometry(0.33, 0.33, 1.1, 48)), [
    std('can-side', { map: canLabel(), metalness: 0.5, roughness: 0.3, clearcoat: 1 }), M.metal(), M.metal(),
  ]);
  body.position.y = 0.55;
  grp.add(body);
  grp.userData.height = 1.1;
  return grp;
}

function createDish(liquid: THREE.Material, white = false) {
  const grp = new THREE.Group();
  const bowl = new THREE.Mesh(
    geo('dish', () => new THREE.LatheGeometry([0, 0.3, 0.42, 0.46, 0.44].map((x, i) => new THREE.Vector2(x, [0, 0, 0.05, 0.16, 0.18][i])), 48)),
    white ? M.ceramicWhite() : M.ceramic()
  );
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  const liq = new THREE.Mesh(geo('dish-liquid', () => new THREE.CircleGeometry(0.41, 40).rotateX(-Math.PI / 2)), liquid);
  liq.position.y = 0.11;
  grp.add(bowl, liq);
  grp.userData.height = 0.2;
  return grp;
}

function createWasabi() {
  const grp = new THREE.Group();
  const g = geo('wasabi', () => {
    const s = new THREE.IcosahedronGeometry(0.28, 4);
    const p = s.attributes.position as THREE.BufferAttribute;
    const r = rng(9);
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
      v.multiplyScalar(1 + (r() - 0.5) * 0.08 + 0.06 * Math.sin(v.x * 18) * Math.cos(v.z * 14));
      if (v.y < 0) v.y *= 0.2;
      p.setXYZ(i, v.x * 1.15, v.y * 0.85, v.z);
    }
    s.computeVertexNormals();
    return s;
  });
  const m = new THREE.Mesh(g, M.wasabi());
  m.position.y = 0.04;
  grp.add(m);
  grp.userData.height = 0.3;
  return grp;
}

function createGinger() {
  const grp = new THREE.Group();
  const g = geo('ginger', () => {
    const c = new THREE.CircleGeometry(0.26, 32, 0, Math.PI * 1.6);
    const p = c.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 9) * 0.025 + p.getY(i) * p.getY(i) * 0.4);
    c.computeVertexNormals();
    return c;
  });
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(g, M.ginger());
    s.rotation.set(-Math.PI / 2 + 0.35, (i / 5) * Math.PI * 2, 0.2);
    s.position.set(Math.cos(i * 1.3) * 0.08, 0.05 + i * 0.03, Math.sin(i * 1.3) * 0.08);
    grp.add(s);
  }
  grp.userData.height = 0.25;
  return grp;
}

function createSauceCup() {
  const grp = new THREE.Group();
  const cup = new THREE.Mesh(geo('cup', () => new THREE.CylinderGeometry(0.3, 0.25, 0.26, 36, 1, true)), std('cup-mat', { color: '#f4f1ea', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }));
  cup.position.y = 0.13;
  const bottom = new THREE.Mesh(geo('cup-b', () => new THREE.CircleGeometry(0.25, 36).rotateX(-Math.PI / 2)), M.ceramicWhite());
  const sauce = new THREE.Mesh(geo('cup-s', () => new THREE.CircleGeometry(0.29, 36).rotateX(-Math.PI / 2)), M.spicy());
  sauce.position.y = 0.22;
  grp.add(cup, bottom, sauce);
  grp.userData.height = 0.26;
  return grp;
}

function createNoodles() {
  const grp = new THREE.Group();
  const box = new THREE.Mesh(
    geo('noodle-box', () => new THREE.CylinderGeometry(0.55, 0.4, 0.75, 40, 1, true)),
    std('noodle-box', { color: '#f4efe6', roughness: 0.65, side: THREE.DoubleSide, clearcoat: 0.2 })
  );
  box.position.y = 0.375;
  const bottom = new THREE.Mesh(geo('noodle-bottom', () => new THREE.CircleGeometry(0.4, 40).rotateX(-Math.PI / 2)), std('noodle-box-b', { color: '#e9e2d6', roughness: 0.7 }));
  bottom.position.y = 0.01;
  const band = new THREE.Mesh(geo('noodle-band', () => new THREE.CylinderGeometry(0.535, 0.505, 0.16, 40, 1, true)), std('noodle-band', { color: '#900000', roughness: 0.5, side: THREE.DoubleSide }));
  band.position.y = 0.55;
  grp.add(box, bottom, band);
  const nm = std('noodle', { color: '#e8b45a', roughness: 0.35, clearcoat: 0.6 });
  const r = rng(77);
  for (let i = 0; i < 22; i++) {
    const pts: THREE.Vector3[] = [];
    const a0 = r() * Math.PI * 2;
    for (let j = 0; j < 6; j++) {
      const a = a0 + j * 0.9 + r() * 0.4;
      const rad = 0.08 + r() * 0.38;
      pts.push(new THREE.Vector3(Math.cos(a) * rad, 0.72 + r() * 0.16, Math.sin(a) * rad));
    }
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.022, 6, false), nm);
    grp.add(t);
  }
  grp.add(sprinkles(10, M.scallion(), 0.86, 5, 0.3, 0.035));
  const chop = std('chop', { color: '#c8965c', roughness: 0.5 });
  [-0.06, 0.06].forEach((x) => {
    const c = new THREE.Mesh(geo('chopstick', () => new THREE.CylinderGeometry(0.018, 0.012, 1.3, 8)), chop);
    c.position.set(x + 0.15, 0.95, 0);
    c.rotation.set(0.2, 0, -0.5);
    grp.add(c);
  });
  grp.userData.height = 1;
  return grp;
}

function createNigiri() {
  const grp = new THREE.Group();
  const rice = new THREE.Mesh(geo('nigiri-rice', () => new THREE.CapsuleGeometry(0.18, 0.42, 6, 16).rotateZ(Math.PI / 2).scale(1, 0.7, 1)), M.rice());
  rice.position.y = 0.13;
  const fish = new THREE.Mesh(
    geo('nigiri-fish', () => {
      const g = new THREE.BoxGeometry(0.95, 0.07, 0.42, 16, 1, 6);
      const p = g.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, p.getY(i) - x * x * 0.45 - z * z * 0.6); }
      g.computeVertexNormals();
      return g;
    }),
    realMaterials.salmon()
  );
  fish.position.y = 0.3;
  grp.add(rice, fish);
  const ng = grainsOn('nigiri', (rice.geometry as THREE.BufferGeometry).clone().translate(0, 0.13, 0), 260);
  if (ng) grp.add(ng);
  grp.userData.height = 0.36;
  return grp;
}

function createEdamame() {
  const grp = new THREE.Group();
  const bowl = new THREE.Mesh(geo('ed-bowl', () => new THREE.LatheGeometry([0, 0.4, 0.62, 0.7, 0.68].map((x, i) => new THREE.Vector2(x, [0, 0, 0.12, 0.34, 0.36][i])), 48)), M.ceramic());
  (bowl.material as THREE.Material).side = THREE.DoubleSide;
  grp.add(bowl);
  const pm = std('edamame', { color: '#5e9a2e', roughness: 0.55, clearcoat: 0.3 });
  const pod = geo('pod', () => new THREE.CapsuleGeometry(0.07, 0.3, 4, 10).scale(1, 1, 0.7));
  const r = rng(31);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(pod, pm);
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.45;
    m.position.set(Math.cos(a) * d, 0.22 + r() * 0.12, Math.sin(a) * d);
    m.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.6, r() * 3, r() * 3);
    grp.add(m);
  }
  grp.add(sprinkles(18, std('salt', { color: '#ffffff', roughness: 0.3 }), 0.36, 8, 0.4, 0.012));
  grp.userData.height = 0.4;
  return grp;
}

function createSnack() {
  const grp = new THREE.Group();
  const plate = new THREE.Mesh(geo('snack-plate', () => new THREE.CylinderGeometry(0.75, 0.7, 0.05, 48)), M.ceramic());
  plate.position.y = 0.025;
  grp.add(plate);
  const piece = geo('snack-piece', () => {
    const s = new THREE.IcosahedronGeometry(0.16, 3);
    const p = s.attributes.position as THREE.BufferAttribute;
    const r = rng(12);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(1 + (r() - 0.5) * 0.18); p.setXYZ(i, v.x * 1.3, v.y * 0.8, v.z); }
    s.computeVertexNormals();
    return s;
  });
  const r = rng(5);
  const pc = crumbsOn('snack-piece', piece, 70);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(piece, M.crust());
    if (pc) m.add(pc.clone());
    const a = (i / 7) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.42, 0.15, Math.sin(a) * 0.42);
    m.rotation.y = r() * 3;
    grp.add(m);
  }
  const dip = createDish(M.spicy(), true);
  dip.scale.setScalar(0.45);
  dip.position.y = 0.05;
  grp.add(dip);
  grp.userData.height = 0.3;
  return grp;
}

const SET_POOL: VisualKind[] = ['philadelphia', 'california', 'hot-crab', 'cheese', 'dragon', 'hot-salmon', 'maki', 'hot-chicken'];

function createSet(variant = '') {
  const grp = new THREE.Group();
  const board = new THREE.Mesh(geo('board', () => new THREE.BoxGeometry(3.6, 0.16, 2.4)), M.board());
  board.position.y = 0.08;
  grp.add(board);
  const r = rng([...variant].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) | 0);
  const shuffled = [...SET_POOL].sort(() => r() - 0.5);
  const kinds: VisualKind[] = Array.from({ length: 9 }, (_, i) => shuffled[i % (variant ? 4 + Math.floor(r() * 4) : 8)]);
  kinds.forEach((k, i) => {
    const p = createPiece(k);
    const col = i % 3, row = Math.floor(i / 3);
    p.position.set(-1.1 + col * 1.1, 0.16 + ROLL_HEIGHT / 2, -0.72 + row * 0.72);
    p.scale.setScalar(0.66);
    p.rotation.y = i;
    grp.add(p);
  });
  grp.userData.height = 0.6;
  return grp;
}

/**
 * Creates a sushi item. Rolls are centred at origin with the cross-section facing +Y;
 * other items sit on y = 0.
 */
export function createPiece(kind: VisualKind, variant = ''): THREE.Group {
  let g: THREE.Group;
  if (ROLLS[kind]) g = createRoll(kind);
  else if (kind === 'tempura-shrimp') g = createShrimp();
  else if (kind === 'burger') g = createBurger();
  else if (kind === 'drink') g = createDrink();
  else if (kind === 'soy') g = createDish(M.soy());
  else if (kind === 'wasabi') g = createWasabi();
  else if (kind === 'ginger') g = createGinger();
  else if (kind === 'sauce') g = createSauceCup();
  else if (kind === 'noodles') g = createNoodles();
  else if (kind === 'nigiri') g = createNigiri();
  else if (kind === 'edamame') g = createEdamame();
  else if (kind === 'snack') g = createSnack();
  else g = createSet(variant);
  g.userData.kind = kind;
  g.userData.isRoll = Boolean(ROLLS[kind]);
  return enableShadows(g) as THREE.Group;
}

export const isRollKind = (k: VisualKind) => Boolean(ROLLS[k]);

export const KIND_LABEL: Partial<Record<VisualKind, string>> = {
  philadelphia: 'Philadelphia',
  california: 'California',
  cheese: 'Cheese Roll',
  'hot-crab': 'İsti Krab',
  'hot-chicken': 'İsti Toyuq',
  'hot-salmon': 'İsti Qızılbalıq',
  'tempura-shrimp': 'Krevet Tempura',
  dragon: 'Green Dragon',
  maki: 'Maki',
};
