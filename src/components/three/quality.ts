/* Device quality tiers for all 3D scenes: HIGH (desktop / strong devices), MEDIUM (standard), LOW (old phones). */
export type Quality = 'high' | 'medium' | 'low';

let cached: Quality | null = null;
const listeners = new Set<(q: Quality) => void>();

function detect(): Quality {
  if (typeof window === 'undefined') return 'medium';
  try {
    const forced = new URLSearchParams(window.location.search).get('q3d');
    if (forced === 'high' || forced === 'medium' || forced === 'low') return forced;
  } catch {}
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const cores = nav.hardwareConcurrency || 4;
  const mem = nav.deviceMemory ?? 4;
  const mobile = window.matchMedia('(max-width: 768px)').matches || /Android|iPhone|iPad|Mobile/i.test(nav.userAgent);
  if (nav.connection?.saveData) return 'low';
  let gpu = '';
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') as WebGLRenderingContext | null;
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = ext && gl ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {}
  const weakGpu = /SwiftShader|llvmpipe|Mali-4|Mali-T|Adreno \(TM\) [3-5]\d\d|PowerVR SGX|Intel\(R\) HD Graphics [2-5]/i.test(gpu);
  if (weakGpu || cores <= 2 || mem <= 2) return 'low';
  if (mobile) return cores >= 6 && mem >= 4 ? 'medium' : 'low';
  return cores >= 8 && mem >= 8 ? 'high' : 'medium';
}

export function getQuality(): Quality {
  if (cached === null) cached = detect();
  return cached;
}

/** Steps quality down at runtime when frame rate drops (never back up within a session). */
export function degradeQuality() {
  const q = getQuality();
  const next: Quality = q === 'high' ? 'medium' : 'low';
  if (next === q) return;
  cached = next;
  listeners.forEach((l) => l(next));
}

export function onQualityChange(fn: (q: Quality) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Render settings per tier */
export const TIER = {
  high: { dpr: 2, shadows: true, grains: 1, crumbs: 1, shadowRes: 2048, sparkles: 40 },
  medium: { dpr: 1.5, shadows: true, grains: 0.45, crumbs: 0.5, shadowRes: 1024, sparkles: 20 },
  low: { dpr: 1, shadows: false, grains: 0, crumbs: 0, shadowRes: 512, sparkles: 0 },
} as const;

/** Geometry detail (rice grains, crumbs): thinner on phones, where thousands of instances cost frame time. */
export const tier = () => {
  const T = TIER[getQuality()];
  return isTouchDevice() ? { ...T, grains: Math.min(T.grains, 0.25), crumbs: Math.min(T.crumbs, 0.35) } : T;
};

/** Phones and tablets (touch-first). Used to pick lighter render settings than desktop. */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Final render settings for one scene.
 * Phones: no real-time shadow maps, lower pixel ratio, low-res contact shadow, and the frame rate capped
 * (30 fps, 24 on weak devices) so the main thread stays free for scrolling and taps.
 */
export function renderSettings(q: Quality = getQuality()) {
  const T = TIER[q];
  const touch = isTouchDevice();
  return {
    ...T,
    touch,
    dpr: touch ? Math.min(q === 'low' ? 1 : 1.25, T.dpr) : T.dpr,
    shadows: touch ? false : T.shadows,
    sparkles: touch ? 0 : T.sparkles,
    grains: touch ? Math.min(T.grains, 0.25) : T.grains,
    contactRes: touch ? 256 : q === 'high' ? 1024 : 512,
    fps: touch ? (q === 'low' ? 24 : 30) : 0, // 0 = uncapped (display rate)
  };
}
