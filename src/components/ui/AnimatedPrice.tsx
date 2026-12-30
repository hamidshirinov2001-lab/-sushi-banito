'use client';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';

/** Counts smoothly to a new amount when the total changes */
export function AnimatedPrice({ value, className }: { value: number; className?: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(), a = from.current, b = value;
    if (a === b || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setShown(b);
      from.current = b;
      return;
    }
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - start) / 450)); // a busy page can hand over a frame time from before the start
      const e = 1 - Math.pow(1 - k, 3);
      setShown(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(step);
      else from.current = b;
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      from.current = b;
    };
  }, [value]);
  return <span className={className}>{money(shown)}</span>;
}
