'use client';
import { useEffect, useRef } from 'react';

/** Smooth custom cursor ring for mouse devices. Native cursor stays visible; disabled for touch and reduced motion. */
export function Cursor() {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = ring.current;
    if (!el) return;
    let x = -100, y = -100, cx = -100, cy = -100, scale = 1, target = 1, raf = 0, shown = false;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      const t = e.target as Element | null;
      target = t && t.closest('a,button,[role="button"],input,select,textarea,label,canvas') ? 1.9 : 1;
      if (!shown) {
        shown = true;
        cx = x;
        cy = y;
        el.style.opacity = '1';
      }
    };
    const leave = () => {
      shown = false;
      el.style.opacity = '0';
    };
    const tick = () => {
      cx += (x - cx) * 0.2;
      cy += (y - cy) * 0.2;
      scale += (target - scale) * 0.18;
      el.style.transform = `translate3d(${cx - 14}px, ${cy - 14}px, 0) scale(${scale})`;
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);
  return (
    <div
      ref={ring}
      aria-hidden
      className="pointer-events-none fixed left-0 top-0 z-[100] hidden h-7 w-7 rounded-full border border-kin/70 opacity-0 mix-blend-difference transition-opacity duration-300 [@media(pointer:fine)]:block"
    />
  );
}
