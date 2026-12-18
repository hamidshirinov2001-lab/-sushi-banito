'use client';
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';

/**
 * Drives a Canvas that runs with frameloop="demand" at a fixed frame rate.
 * Animations use the clock, so they keep their speed; only the number of rendered frames drops.
 * Stops while the tab is hidden.
 */
export function FrameCap({ fps, active, pauseOnScroll = false }: { fps: number; active: boolean; pauseOnScroll?: boolean }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    if (!active || !fps) return;
    const interval = 1000 / fps;
    let raf = 0;
    let last = 0;
    // decorative scenes hold still while the page is being scrolled, so scrolling gets the whole frame
    let scrolledAt = 0;
    const onScroll = () => (scrolledAt = performance.now());
    if (pauseOnScroll) window.addEventListener('scroll', onScroll, { passive: true });
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      if (pauseOnScroll && t - scrolledAt < 140) return;
      if (t - last >= interval - 1.5) {
        last = t;
        invalidate();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [fps, active, invalidate, pauseOnScroll]);
  return null;
}

/** frameloop value for a scene: off when not visible, capped on phones, display rate elsewhere. */
export const loopMode = (active: boolean, fps: number) => (!active ? 'never' : fps ? 'demand' : 'always');
