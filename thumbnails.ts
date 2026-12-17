/* Renders product thumbnails from the procedural 3D models with one shared offscreen renderer. */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { VisualKind } from '@/lib/types';
import { createPiece, isRollKind, ROLL_HEIGHT } from './sushi';

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
const results = new Map<string, string>();
const pending = new Map<string, Promise<string | null>>();
let chain: Promise<unknown> = Promise.resolve();

function init() {
  if (renderer) return renderer;
  const canvas = document.createElement('canvas');
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(480, 480, false);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  scene.add(new THREE.HemisphereLight('#fff3e0', '#1a1410', 0.5));
  const key = new THREE.DirectionalLight('#ffe2bd', 2.6);
  key.position.set(3, 6, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#9fc3ff', 1.2);
  rim.position.set(-4, 3, -4);
  scene.add(rim);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  return renderer;
}

function compose(kind: VisualKind, variant: string): THREE.Group {
  const g = new THREE.Group();
  if (isRollKind(kind)) {
    const front = createPiece(kind);
    front.rotation.set(1.05, 0, 0.12);
    front.position.set(0.15, ROLL_HEIGHT / 2 + 0.1, 0.55);
    const b = createPiece(kind);
    b.position.set(-0.62, ROLL_HEIGHT / 2, -0.15);
    b.rotation.y = 1.2;
    const c = createPiece(kind);
    c.position.set(0.55, ROLL_HEIGHT / 2, -0.5);
    c.rotation.y = 2.4;
    g.add(b, c, front);
  } else if (kind === 'tempura-shrimp') {
    [-0.35, 0, 0.35].forEach((z, i) => {
      const s = createPiece(kind);
      s.position.set(i * 0.12 - 0.12, 0, z);
      s.rotation.y = -0.3 + i * 0.25;
      g.add(s);
    });
  } else {
    g.add(createPiece(kind, variant));
  }
  return g;
}

function render(kind: VisualKind, variant: string): string | null {
  const r = init();
  if (!r) return null;
  const subject = compose(kind, variant);
  scene.add(subject);
  const box = new THREE.Box3().setFromObject(subject);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).length();
  const dir = new THREE.Vector3(0, kind === 'set' ? 0.95 : 0.62, 1).normalize();
  camera.position.copy(center).addScaledVector(dir, size * 1.55);
  camera.lookAt(center);
  r.render(scene, camera);
  let url = r.domElement.toDataURL('image/webp', 0.86);
  if (!url.startsWith('data:image/webp')) url = r.domElement.toDataURL('image/png');
  scene.remove(subject);
  return url;
}

/** Returns a cached data-URL thumbnail for a visual kind. Renders lazily, one at a time. */
export function getThumbnail(kind: VisualKind, variant = ''): Promise<string | null> {
  const key = `${kind}:${variant}`;
  const hit = results.get(key);
  if (hit) return Promise.resolve(hit);
  const p = pending.get(key);
  if (p) return p;
  const job = (chain = chain.then(
    () =>
      new Promise<string | null>((resolve) => {
        const run = () => {
          try {
            const url = render(kind, variant);
            if (url) results.set(key, url);
            resolve(url);
          } catch (e) {
            console.warn('[thumb]', e);
            resolve(null);
          }
        };
        if ('requestIdleCallback' in window) (window as Window & typeof globalThis).requestIdleCallback(run, { timeout: 400 });
        else setTimeout(run, 16);
      })
  )) as Promise<string | null>;
  pending.set(key, job);
  return job;
}
