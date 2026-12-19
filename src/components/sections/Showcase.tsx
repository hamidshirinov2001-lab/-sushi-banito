'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Chapter } from './Home';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { unitPrice } from '@/lib/pricing';
import { money } from '@/lib/format';
import type { Product } from '@/lib/types';
import { hasWebGL, whenScrollIdle } from '@/components/three/utils';
import { ThreeGuard } from '@/components/three/ThreeGuard';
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
  const [spin, setSpin] = useState(0);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [active, setActive] = useState(false);
  const [touch, setTouch] = useState(false);
  const [near, setNear] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setWebgl(hasWebGL());
    setTouch(window.matchMedia('(pointer: coarse)').matches);
    // load the scene a little before it scrolls in, but only render frames while it is actually on screen
    // build the 3D scene once the section is near and the visitor has paused scrolling, never mid-gesture
    let cancelIdle = () => {};
    const pre = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          pre.disconnect();
          cancelIdle = whenScrollIdle(() => setNear(true), 300);
        }
      },
      { rootMargin: '600px 0px' },
    );
    const vis = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.01 });
    if (box.current) {
      pre.observe(box.current);
      vis.observe(box.current);
    }
    return () => {
      pre.disconnect();
      vis.disconnect();
      cancelIdle();
    };
  }, []);

  if (!items.length) return null;
  const p = items[Math.min(idx, items.length - 1)];
  const go = (d: number) => {
    setIdx((i) => (i + d + items.length) % items.length);
    playSound('section');
  };

  return (
    <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_70%_40%,#2a1512_0%,#0e0c0b_62%)] py-20 md:py-28">
      <div className="container-x">
        <Chapter n={4} label="Sushi təcrübəsi" title={<>Hər rolu<br className="hidden md:block" /> yaxından gör</>}>
          <p className="max-w-sm text-ivory-400">Kəsiyə bax, çevir, yaxınlaşdır. Qiymət və ədəd menyudan canlı gəlir.</p>
        </Chapter>
      </div>
      <div className="container-x grid grid-cols-[minmax(0,1fr)] items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] md:gap-12">
        <div className="order-2 md:order-1">
          <div key={p.id} className="showcase-in rounded-[2rem] border border-ivory/10 bg-ink/70 p-6 md:p-8">
            <p className="text-xs text-ivory-400">{idx + 1} / {items.length}</p>
            <h3 className="mt-1 font-display text-3xl font-bold">{p.name}</h3>
            {p.description && <p className="mt-2 text-sm leading-relaxed text-ivory-200">{p.description}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <span className="font-display text-3xl font-bold text-sushi">{money(unitPrice(p))}</span>
              {p.pieces > 0 && <span className="rounded-full bg-ivory/5 px-3 py-1 text-sm text-ivory-200">{p.pieces} əd.</span>}
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                className="btn-primary min-h-[48px]"
                onClick={() => {
                  add(p.id);
                  notify(`${p.name} — səbətə əlavə olundu`);
                  playSound('add');
                }}
              >
                + Səbətə at
              </button>
              <button className="btn-ghost min-h-[48px] min-w-[48px] !px-4" onClick={() => go(-1)} aria-label="Əvvəlki">←</button>
              <button className="btn-ghost min-h-[48px] min-w-[48px] !px-4" onClick={() => go(1)} aria-label="Növbəti">→</button>
            </div>
          </div>

          <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
            {items.map((x, i) => (
              <button
                key={x.id}
                onClick={() => setIdx(i)}
                aria-pressed={i === idx}
                className={`min-h-[44px] shrink-0 rounded-full border px-4 text-sm transition duration-150 ${i === idx ? 'border-sushi bg-sushi/15 text-ivory' : 'border-ivory/10 text-ivory-400 hover:border-ivory/30'}`}
              >
                {x.name.replace(/\s*\(.*\)\s*/, '')}
              </button>
            ))}
          </div>

          {/* the box builder lives here now: same 3D world, one step further */}
          <Link href="/builder" className="group mt-8 flex items-center justify-between gap-4 rounded-[1.5rem] border border-kin/20 bg-[linear-gradient(120deg,rgba(201,163,91,.10),transparent)] p-5 transition hover:border-kin/50">
            <span>
              <span className="block text-[11px] uppercase tracking-[0.3em] text-kin">Öz qutunu qur</span>
              <span className="mt-1 block font-display text-lg font-semibold">Rolları seç, qutuya düzülməsinə bax</span>
            </span>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-kin/15 text-kin transition group-hover:bg-kin group-hover:text-ink">→</span>
          </Link>
        </div>

        <div ref={box} className="relative order-1 aspect-square w-full md:order-2 md:aspect-[5/4]">
          <div className="absolute inset-[12%] rounded-full bg-[radial-gradient(circle,rgba(255,214,170,.16),transparent_65%)]" />
          {webgl === true && near && (
            <ThreeGuard
              fallback={
                <div className="absolute inset-[10%]">
                  <ProductImage product={p} className="h-full w-full object-contain" />
                </div>
              }
            >
              <ShowcaseScene kind={p.visual} active={active} zoom={zoom} spin={spin} interactive={!touch} />
            </ThreeGuard>
          )}
          {webgl !== true || !near ? (
            <div className="absolute inset-[10%]">
              <ProductImage product={p} className="h-full w-full object-contain" />
            </div>
          ) : null}
          {webgl && (
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button className="grid h-11 w-11 place-items-center rounded-full border border-ivory/15 bg-ink/80 text-lg" onClick={() => setSpin((v) => v + 1)} aria-label="Çevir">↻</button>
              <button className="grid h-11 w-11 place-items-center rounded-full border border-ivory/15 bg-ink/80 text-lg" onClick={() => setZoom((z) => Math.max(0, z - 0.3))} aria-label="Uzaqlaşdır">−</button>
              <button className="grid h-11 w-11 place-items-center rounded-full border border-ivory/15 bg-ink/80 text-lg" onClick={() => setZoom((z) => Math.min(1, z + 0.3))} aria-label="Yaxınlaşdır">+</button>
            </div>
          )}
          {webgl && !touch && <p className="pointer-events-none absolute bottom-5 left-4 text-xs text-ivory-400">Sürüşdürərək fırlat</p>}
        </div>
      </div>
    </section>
  );
}
