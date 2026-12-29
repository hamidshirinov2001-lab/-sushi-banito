'use client';
import { useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { useCake } from '@/store/cake';
import { CartDrawer } from './CartDrawer';
import { QuickView } from './QuickView';
import { OverlayHistory } from './OverlayHistory';
import { useThemeSync } from '@/lib/theme';

function Toast() {
  const toast = useUI((s) => s.toast);
  const notify = useUI((s) => s.notify);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => useUI.setState({ toast: null }), 2200);
    return () => clearTimeout(t);
  }, [toast, notify]);
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[148px] z-[80] flex justify-center md:bottom-8">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10 }}
            className="flex items-center gap-3 rounded-full border border-sushi/30 bg-ink-700/95 px-5 py-3 text-sm text-ivory shadow-glow backdrop-blur"
          >
            <span className="grid h-6 w-6 place-items-center rounded-full bg-sushi text-xs text-ink">✓</span>
            {toast.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const load = useCatalog((s) => s.load);
  const pathname = usePathname();
  useThemeSync(pathname);
  const isAdmin = pathname?.startsWith('/admin');
  useEffect(() => {
    load();
  }, [load]);
  // whether sushi cakes are offered, and their settings: one small request, after the page itself
  useEffect(() => {
    if (isAdmin) return;
    const id = setTimeout(() => useCake.getState().load(), 1200);
    return () => clearTimeout(id);
  }, [isAdmin, pathname]);
  // Changes from the admin panel reach a page that is already open: every minute while it is on screen, and when the
  // visitor comes back to it, moves to another page or gets the connection back.
  useEffect(() => {
    if (isAdmin) return;
    const check = (age: number) => () => {
      if (document.visibilityState === 'visible') useCatalog.getState().refresh(age);
    };
    const tick = setInterval(check(0), 60_000);
    const back = check(10_000);
    document.addEventListener('visibilitychange', back);
    window.addEventListener('online', back);
    return () => {
      clearInterval(tick);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('online', back);
    };
  }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin && useCatalog.getState().loaded) useCatalog.getState().refresh(15_000);
  }, [pathname, isAdmin]);
  return (
    // "reduce motion" in the phone's settings: drawers and dialogs appear without sliding or scaling (fades stay)
    <MotionConfig reducedMotion="user">
      {children}
      {!isAdmin && (
        <>
          <OverlayHistory />
          <CartDrawer />
          <QuickView />
          <Toast />
        </>
      )}
    </MotionConfig>
  );
}
