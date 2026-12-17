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
  philadelphia: 'philadelphia',
  california: 'california',
  cheese: 'cheese',
  'hot-crab': 'hot',
  'hot-chicken': 'hot',
  'hot-salmon': 'hot',
  'tempura-shrimp': 'tempura',
  dragon: 'special',
  maki: 'maki',
};
