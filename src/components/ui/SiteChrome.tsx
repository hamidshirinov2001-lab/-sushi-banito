'use client';
import { useEffect, useRef, useState } from 'react';

/** Thin reading-progress bar (passive scroll listener, one rAF per frame, transform only). */
export function ScrollProgress() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${h > 0 ? Math.min(1, window.scrollY / h) : 0})`;
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on, { passive: true });
    update();
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      cancelAnimationFrame(raf);
    };
  }, []);
  return <div ref={bar} aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2px] origin-left scale-x-0 bg-gradient-to-r from-sushi to-kin" />;
}

/** Friendly notice when the connection drops (nothing is lost; the cart is stored on the device). */
export function OfflineNotice() {
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    setOffline(!navigator.onLine);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  if (!offline) return null;
  return (
    <div role="status" className="fixed inset-x-3 top-20 z-[70] mx-auto max-w-md rounded-2xl border border-kin/30 bg-ink/95 px-4 py-3 text-center text-sm text-ivory shadow-lg backdrop-blur">
      İnternet bağlantısı yoxdur. Səbətiniz qorunur — bağlantı bərpa olunanda davam edə bilərsiniz.
    </div>
  );
}

export function SkipLink() {
  return (
    <a href="#main" className="sr-only z-[80] rounded-full bg-sushi px-4 py-2 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">
      Əsas məzmuna keç
    </a>
  );
}
