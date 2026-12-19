'use client';
import { playSound } from '@/lib/sound';
import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useUI } from '@/store/ui';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useT } from '@/i18n';
import { categoryById } from '@/data/categories';
import { ProductImage } from './ProductImage';
import { Badge, Price, Qty } from './bits';

export function QuickView() {
  const t = useT();
  const id = useUI((s) => s.quickView);
  const close = () => useUI.getState().openQuickView(null);
  const product = useCatalog((s) => (id ? s.byId[id] : undefined));
  const add = useCart((s) => s.addProduct);
  const notify = useUI((s) => s.notify);
  const [qty, setQty] = useState(1);
  useEffect(() => {
    setQty(1);
  }, [id]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <AnimatePresence>
      {product && (
        <motion.div className="fixed inset-0 z-[72] flex items-end justify-center bg-black/70 backdrop-blur-sm md:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close}>
          <motion.div
            role="dialog"
            aria-label={product.name}
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 60, opacity: 0 }}
            transition={{ type: 'spring', damping: 28, stiffness: 260 }}
            className="relative grid max-h-[92dvh] w-full max-w-4xl overflow-y-auto rounded-t-[2rem] border border-ivory/10 bg-ink-800 md:grid-cols-2 md:rounded-[2rem]"
          >
            <button onClick={close} className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full bg-ink/70 hover:bg-ink" aria-label={t.common.close}>
              ✕
            </button>
            <div className="relative aspect-square bg-[radial-gradient(circle_at_50%_60%,rgba(246,118,38,.18),transparent_60%)]">
              <ProductImage product={product} className="p-6" />
            </div>
            <div className="flex flex-col p-6 md:p-10">
              <p className="eyebrow">{categoryById[product.category]?.name}</p>
              <h3 className="h-display mt-3 text-4xl">{product.name}</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.badges.map((b) => (
                  <Badge key={b} id={b} />
                ))}
                {product.pieces > 0 && (
                  <span className="rounded-full bg-ivory/5 px-3 py-1 text-xs">
                    {product.pieces} {t.common.pieces}
                  </span>
                )}
              </div>
              <p className="mt-5 leading-relaxed text-ivory-200">{product.description}</p>
              {product.ingredients.length > 0 && (
                <div className="mt-5">
                  <p className="label">{t.common.ingredients}</p>
                  <div className="flex flex-wrap gap-2">
                    {product.ingredients.map((i) => (
                      <span key={i} className="rounded-full border border-ivory/10 px-3 py-1 text-xs text-ivory-200">
                        {i}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-auto pt-8">
                <Price product={product} />
                <div className="mt-4 flex items-center gap-3">
                  <Qty value={qty} onChange={(v) => setQty(Math.max(1, v))} />
                  <button
                    className="btn-primary flex-1 !py-4"
                    onClick={() => {
                      add(product.id, qty);
                      playSound('add');
                      notify(`${product.name} × ${qty} — ${t.common.added}`);
                      close();
                    }}
                  >
                    {t.common.add}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
