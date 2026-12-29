'use client';
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { playSound } from '@/lib/sound';
import { useUI } from '@/store/ui';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useT } from '@/i18n';
import { money } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import { categoryById } from '@/data/categories';
import type { Product } from '@/lib/types';
import { hasPhoto } from './ProductImage';
import { badgesOf, discountOf } from './ProductCard';
import { Badge, Price, Qty } from './bits';
import { Plate } from './Plate';

const close = () => useUI.getState().openQuickView(null);

export function QuickView() {
  const id = useUI((s) => s.quickView);
  const product = useCatalog((s) => (id ? s.byId[id] : undefined));
  return <AnimatePresence>{product && <Sheet key={product.id} product={product} />}</AnimatePresence>;
}

/** Product details: a sheet from the bottom on phones, a dialog on wider screens. Shows only what is stored for the product. */
function Sheet({ product }: { product: Product }) {
  const t = useT();
  const [qty, setQty] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

  // keyboard and screen reader: focus moves in, stays in, and returns to where it was
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus({ preventScroll: true });
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close();
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled)')];
      const edge = e.shiftKey ? f[0] : f[f.length - 1];
      if (document.activeElement === edge || (e.shiftKey && document.activeElement === box.current)) {
        e.preventDefault();
        (e.shiftKey ? f[f.length - 1] : f[0]).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      before?.focus({ preventScroll: true });
    };
  }, []);

  const add = () => {
    if (sent.current) return; // the sheet is closing: a second tap must not add the product again
    sent.current = true;
    useCart.getState().addProduct(product.id, qty);
    playSound('add');
    useUI.getState().notify(`${product.name} × ${qty} — ${t.common.added}`);
    close();
  };
  const badges = badgesOf(product);
  const off = discountOf(product);

  return (
    <motion.div className="fixed inset-0 z-[72] flex items-end justify-center bg-black/60 md:items-center md:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={close}>
      <motion.div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qv-name"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        initial={{ y: 48 }}
        animate={{ y: 0 }}
        exit={{ y: 48 }}
        transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-[1.75rem] surface bg-ink-800 text-ivory outline-none md:rounded-[1.75rem]"
      >
        <button type="button" onClick={close} className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-ink-700 text-ivory" aria-label={t.common.close}>✕</button>
        <div className="overflow-y-auto md:grid md:grid-cols-2 md:items-center">
          <div className="px-6 pb-2 pt-8 md:p-10">
            <Plate product={product} priority large sizes="(max-width: 768px) 62vw, 300px" className="mx-auto w-[62vw] max-w-[260px] md:w-full md:max-w-[300px]" />
            {!hasPhoto(product) && <p className="mt-3 text-center text-xs text-ivory-400">İllüstrasiya. Bu məhsulun fotosu hələ yoxdur.</p>}
          </div>
          <div className="px-6 pb-5 pt-3 md:py-12 md:pl-2 md:pr-10">
            <p className="text-sm font-medium text-ivory-400">{categoryById[product.category]?.name}</p>
            <h2 id="qv-name" className="mt-1 font-display text-2xl font-bold leading-tight md:text-3xl">{product.name}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Price product={product} />
              {off > 0 && <span className="rounded-full bg-shu px-2.5 py-1 text-xs font-bold text-white">−{off}%</span>}
              {product.pieces > 0 && <span className="text-sm text-ivory-200">{product.pieces} {t.common.pieces}</span>}
              {badges.map((b) => <Badge key={b} id={b} />)}
            </div>
            {product.description.trim() && <p className="mt-4 leading-relaxed text-ivory-200">{product.description}</p>}
            {product.ingredients.length > 0 && (
              <p className="mt-4 text-sm leading-relaxed text-ivory-200"><strong className="font-semibold text-ivory">{t.common.ingredients}:</strong> {product.ingredients.join(', ')}</p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 border-t border-ivory/10 px-5 py-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <Qty value={qty} onChange={(v) => setQty(Math.min(99, Math.max(1, v)))} />
          <button type="button" className="btn-primary flex-1 !px-4 !py-4" onClick={add}>{t.common.add} · {money(unitPrice(product) * qty)}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
