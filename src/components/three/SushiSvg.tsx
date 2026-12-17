import type { VisualKind } from '@/lib/types';

/** Lightweight vector fallback (used when WebGL is unavailable or while thumbnails render). */
const OUTER: Partial<Record<VisualKind, string>> = {
  philadelphia: '#f26a2e', california: '#f0782a', cheese: '#f4eee2', 'hot-crab': '#c98a3a', 'hot-chicken': '#c98a3a',
  'hot-salmon': '#c98a3a', dragon: '#8bb043', maki: '#16201a',
};

export function SushiSvg({ kind, className }: { kind: VisualKind; className?: string }) {
  const outer = OUTER[kind];
  if (!outer) {
    return (
      <svg viewBox="0 0 100 100" className={className} aria-hidden>
        <ellipse cx="50" cy="70" rx="34" ry="8" fill="rgba(0,0,0,.35)" />
        <rect x="22" y="36" width="56" height="30" rx="14" fill="#c98a3a" />
        <circle cx="38" cy="50" r="4" fill="#e7b066" />
        <circle cx="58" cy="46" r="3" fill="#e7b066" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <ellipse cx="50" cy="78" rx="34" ry="8" fill="rgba(0,0,0,.35)" />
      <circle cx="50" cy="48" r="32" fill={outer} />
      <circle cx="50" cy="48" r="27" fill="#efe8da" />
      <circle cx="50" cy="48" r="13" fill="#141b16" />
      <circle cx="50" cy="48" r="11" fill="#e9e1d1" />
      <ellipse cx="45" cy="47" rx="6" ry="4" fill="#f26a2e" />
      <rect x="50" y="45" width="8" height="5" rx="1" fill="#9cc04f" />
    </svg>
  );
}
