import type { CategoryId, VisualKind } from '@/lib/types';

let webglCache: boolean | null = null;
/** Checks WebGL support once (creating many test contexts would exhaust the browser limit). */
export function hasWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (webglCache !== null) return webglCache;
  try {
    // three.js r163+ renders with WebGL2 only, so a WebGL1-only browser must get the fallback (not an empty canvas)
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') as WebGL2RenderingContext | null;
    webglCache = Boolean(gl && !gl.isContextLost() && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 2048);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/** Marks WebGL as unusable for the rest of the visit (e.g. after a renderer failed to start). */
export function markWebGLBroken() {
  webglCache = false;
}

export const isMobileViewport = () => typeof window !== 'undefined' && window.matchMedia('(max-width: 768px)').matches;
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const KIND_CATEGORY: Partial<Record<VisualKind, CategoryId>> = {
  philadelphia: 'rolls',
  california: 'rolls',
  cheese: 'rolls',
  'hot-crab': 'rolls',
  'hot-chicken': 'rolls',
  'hot-salmon': 'rolls',
  'tempura-shrimp': 'snacks',
  dragon: 'rolls',
  maki: 'rolls',
};

/**
 * Runs `cb` once the page has not been scrolled for `quiet` ms (and the browser is idle).
 * Used to create 3D scenes between scroll gestures, never in the middle of one.
 * Returns a cancel function.
 */
export function whenScrollIdle(cb: () => void, quiet = 250): () => void {
  let last = performance.now();
  let timer = 0;
  let cancelled = false;
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
  const onScroll = () => {
    last = performance.now();
  };
  const check = () => {
    if (cancelled) return;
    const wait = quiet - (performance.now() - last);
    if (wait > 0) {
      timer = window.setTimeout(check, wait + 20);
      return;
    }
    window.removeEventListener('scroll', onScroll);
    if (w.requestIdleCallback) w.requestIdleCallback(() => !cancelled && cb(), { timeout: 800 });
    else cb();
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  timer = window.setTimeout(check, 0);
  return () => {
    cancelled = true;
    clearTimeout(timer);
    window.removeEventListener('scroll', onScroll);
  };
}

/** Frees the GPU memory of an object made outside React (geometries, materials, textures). */
export function disposeObject(root: import('three').Object3D) {
  root.traverse((o) => {
    const m = o as import('three').Mesh;
    m.geometry?.dispose?.();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      for (const v of Object.values(mat)) if (v && typeof v === 'object' && 'isTexture' in v) (v as import('three').Texture).dispose();
      mat.dispose();
    }
  });
}

/**
 * In production three.js does not need to read back every shader's compile log: that read (getProgramInfoLog)
 * forces the browser to finish compiling synchronously and froze the page for ~0.4 s on slower phones.
 * Kept on in development, where shader errors must be visible.
 */
export function noShaderChecks(gl: import('three').WebGLRenderer) {
  if (process.env.NODE_ENV === 'production') gl.debug.checkShaderErrors = false;
}

/**
 * Runs `cb` once the visitor has done nothing (no scroll, tap, key, touch) for `quiet` ms and the browser is idle.
 * A tap on a link cancels it for good: the visitor is leaving, so the scene is never built.
 * Returns a cancel function.
 */
export function whenUserIdle(cb: () => void, quiet: number): () => void {
  let timer = 0;
  let cancelled = false;
  const w = window as Window & { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => number };
  const evs = ['scroll', 'pointerdown', 'keydown', 'touchstart', 'wheel'] as const;
  const arm = () => {
    clearTimeout(timer);
    timer = window.setTimeout(fire, quiet);
  };
  const onEvent = (e: Event) => {
    if (e.type === 'pointerdown' && (e.target as HTMLElement | null)?.closest?.('a[href]')) return stop();
    arm();
  };
  const stop = () => {
    cancelled = true;
    clearTimeout(timer);
    evs.forEach((t) => window.removeEventListener(t, onEvent, true));
  };
  const fire = () => {
    if (cancelled) return;
    evs.forEach((t) => window.removeEventListener(t, onEvent, true));
    if (w.requestIdleCallback) w.requestIdleCallback(() => !cancelled && cb(), { timeout: 800 });
    else cb();
  };
  evs.forEach((t) => window.addEventListener(t, onEvent, { capture: true, passive: true }));
  arm();
  return stop;
}
