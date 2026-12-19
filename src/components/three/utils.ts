import type { CategoryId, VisualKind } from '@/lib/types';

let webglCache: boolean | null = null;
/** Checks WebGL support once (creating many test contexts would exhaust the browser limit). */
export function hasWebGL(): boolean {
  if (typeof window === 'undefined') return false;
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webglCache = Boolean(window.WebGLRenderingContext && gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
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
