'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { unitPrice } from '@/lib/pricing';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';
import { hasWebGL } from '@/components/three/utils';
import { ProductImage } from '@/components/ui/ProductImage';
import { playSound } from '@/lib/sound';

const ShowcaseScene = dynamic(() => import('@/components/three/ShowcaseScene'), { ssr: false });

/** Signature items, found in the live menu by name. Only items that exist in the database are shown. */
const WANTED: [string, RegExp][] = [
  ['philadelphia', /filadelf/i],
  ['california', /kaliforniya roll/i],
  ['cheese', /cheese roll/i],
  ['alaska', /alaska/i],
  ['hot-crab', /hot krab/i],
  ['hot-chicken', /hot chicken/i],
  ['hot-salmon', /hot salmon/i],
  ['tempura', /krevetka tempura/i],
  ['burger', /sushi burger/i],
];

export function Showcase() {
  const products = useCatalog((s) => s.products);
  const add = useCart((s) => s.addProduct);
  const notify = useUI((s) => s.notify);
  const items = useMemo(() => {
    const out: Product[] = [];
    for (const [, re] of WANTED) {
      const p = products.find((x) => re.test(x.name) && !out.includes(x) && x.category !== 'sets');
      if (p) out.push(p);
    }
    return out;
  }, [products]);
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(0.15);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [active, setActive] = useState(false);
  const [touch, setTouch] = useState(false);
  const [near, setNear] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWebgl(hasWebGL());
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    // load the scene a little before it scrolls in, but only render frames while it is actually on screen
    const pre = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px 0px' });
    const vis = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.01 });
    if (box.current) {
      pre.observe(box.current);
      vis.observe(box.current);
    }
    return () => {
      pre.disconnect();
      vis.disconnect();
    };
  }, []);

  if (!items.length) return null;
  const p = items[Math.min(idx, items.length - 1)];
  const go = (d: number) => {
    setIdx((i) => (i + d + items.length) % items.length);
    playSound('section');
  };

  return (
    <section className="relative mt-24 overflow-hidden bg-[radial-gradient(ellipse_at_70%_40%,#2a1512_0%,#0e0c0b_60%)] py-20 md:mt-36 md:py-28">
      <div className="container-x grid items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="order-2 md:order-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-kin">3D vitrin</p>
          <h2 className="h-display mt-3 text-4xl md:text-6xl">Hər rolu yaxından gör</h2>
          <p className="mt-4 max-w-md text-ivory-400">Fırlat, yaxınlaşdır, kəsiyə bax. Qiymət və say menyudan canlı gəlir.</p>

          <AnimatePresence mode="wait">
            <motion.div key={p.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.45 }} className="mt-8 rounded-3xl border border-ivory/10 bg-ink/60 p-6 backdrop-blur">
              <p className="text-xs text-ivory-400">{idx + 1} / {items.length}</p>
              <h3 className="mt-1 font-display text-3xl">{p.name}</h3>
              {p.description && <p className="mt-2 text-sm leading-relaxed text-ivory-200">{p.description}</p>}
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="font-display text-3xl text-sushi">{money(unitPrice(p))}</span>
                {p.pieces > 0 && <span className="rounded-full bg-ivory/5 px-3 py-1 text-sm text-ivory-200">{p.pieces} əd.</span>}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  className="btn-primary"
                  onClick={() => {
                    add(p.id);
                    notify(`${p.name} — səbətə əlavə olundu`);
                    playSound('add');
                  }}
                >
                  + Səbətə at
                </button>
                <button className="btn-ghost" onClick={() => go(-1)} aria-label="Əvvəlki">←</button>
                <button className="btn-ghost" onClick={() => go(1)} aria-label="Növbəti">→</button>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
            {items.map((x, i) => (
              <button
                key={x.id}
                onClick={() => setIdx(i)}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition ${i === idx ? 'border-sushi bg-sushi/15 text-ivory' : 'border-ivory/10 text-ivory-400 hover:border-ivory/30'}`}
              >
                {x.name.replace(/\s*\(.*\)\s*/, '')}
              </button>
            ))}
          </div>
        </div>

        <div ref={box} className="relative order-1 aspect-square w-full md:order-2 md:aspect-[5/4]">
          <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(255,214,170,.16),transparent_65%)]" />
          {webgl === true && near && <ShowcaseScene kind={p.visual} active={active} zoom={zoom} interactive={!touch} />}
          {webgl === true && !near && <div className="absolute inset-[10%]"><ProductImage product={p} /></div>}
          {webgl === false && (
            <div className="absolute inset-[10%]">
              <ProductImage product={p} className="h-full w-full object-contain" />
            </div>
          )}
          {webgl && (
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button className="grid h-10 w-10 place-items-center rounded-full border border-ivory/15 bg-ink/60 text-lg backdrop-blur" onClick={() => setZoom((z) => Math.max(0, z - 0.3))} aria-label="Uzaqlaşdır">−</button>
              <button className="grid h-10 w-10 place-items-center rounded-full border border-ivory/15 bg-ink/60 text-lg backdrop-blur" onClick={() => setZoom((z) => Math.min(1, z + 0.3))} aria-label="Yaxınlaşdır">+</button>
            </div>
          )}
          {webgl && !touch && <p className="pointer-events-none absolute bottom-4 left-4 text-xs text-ivory-400">Sürüşdürərək fırlat</p>}
        </div>
      </div>
    </section>
  );
}
