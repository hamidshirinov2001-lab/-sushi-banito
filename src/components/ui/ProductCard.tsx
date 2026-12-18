'use client';
import { playSound } from '@/lib/sound';
import { useRef } from 'react';
import { motion } from 'framer-motion';
import type { Product } from '@/lib/types';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { cx } from '@/lib/format';
import { ProductImage } from './ProductImage';
import { Badge, Price } from './bits';

export function ProductCard({ product, large }: { product: Product; large?: boolean }) {
  const t = useT();
  const add = useCart((s) => s.addProduct);
  // selectors (not the whole store): a toast or cart change must not re-render every card on the page
  const notify = useUI((s) => s.notify);
  const openQuickView = useUI((s) => s.openQuickView);
  const toggleFavorite = useUI((s) => s.toggleFavorite);
  const fav = useUI((s) => s.favorites.includes(product.id));
  const ref = useRef<HTMLDivElement>(null);

  // subtle 3D tilt (pointer devices only)
  const onMove = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${-y * 7}deg) rotateY(${x * 9}deg) translateY(-4px)`;
    ref.current.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
    ref.current.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
  };
  const onLeave = () => {
    if (ref.current) ref.current.style.transform = '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
    >
      <div
        ref={ref}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        className="tilt-3d card group relative flex h-full flex-col overflow-hidden p-4 transition-[transform,border-color] duration-300 ease-out hover:border-sushi/30 md:p-5"
      >
        <div
          className="pointer-events-none absolute inset-0 hidden opacity-0 transition-opacity [@media(hover:hover)]:block duration-300 group-hover:opacity-100"
          style={{ background: 'radial-gradient(400px circle at var(--gx,50%) var(--gy,50%), rgba(246,118,38,.12), transparent 60%)' }}
        />
        <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-1.5">
          {product.badges.map((b) => (
            <Badge key={b} id={b} />
          ))}
        </div>
        <button
          onClick={() => toggleFavorite(product.id)}
          aria-label="Seçilmişlərə əlavə et"
          className={cx('absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full border text-sm transition', fav ? 'border-shu bg-shu text-ivory' : 'border-ivory/10 bg-ink/50 text-ivory-200 hover:border-ivory/40')}
        >
          {fav ? '♥' : '♡'}
        </button>
        <button onClick={() => openQuickView(product.id)} className={cx('relative mx-auto mt-6 block w-full', large ? 'aspect-[4/3]' : 'aspect-square')} aria-label={product.name}>
          <div className="absolute inset-x-10 bottom-2 hidden h-6 rounded-full bg-sushi/20 blur-2xl transition group-hover:bg-sushi/35 [@media(hover:hover)]:block" />
          <div className="tilt-z relative h-full w-full transition duration-500 group-hover:scale-[1.06]">
            <ProductImage product={product} />
          </div>
        </button>
        <div className="mt-4 flex flex-1 flex-col">
          <div className="flex items-start justify-between gap-3">
            <button onClick={() => openQuickView(product.id)} className="text-left font-display text-xl leading-tight hover:text-sushi md:text-[22px]">
              {product.name}
            </button>
            {product.pieces > 0 && (
              <span className="mt-1 whitespace-nowrap rounded-full bg-ivory/5 px-2.5 py-1 text-xs text-ivory-200">
                {product.pieces} {t.common.pcs}
              </span>
            )}
          </div>
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ivory-400">{product.description}</p>
          <div className="mt-auto flex items-center justify-between pt-5">
            <Price product={product} />
            <button
              onClick={() => {
                add(product.id);
                playSound('add');
                notify(`${product.name} — ${t.common.added}`);
              }}
              className="btn-primary !px-4 !py-2.5"
            >
              + {t.common.add}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
