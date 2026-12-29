'use client';
import { playSound } from '@/lib/sound';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useBox, type ExtraKey } from '@/store/box';
import { BackToMenu } from '@/components/ui/BackToMenu';
import { useT } from '@/i18n';
import { categories } from '@/data/categories';
import { unitPrice } from '@/lib/pricing';
import { money, cx } from '@/lib/format';
import { hasWebGL } from '@/components/three/utils';
import { ThreeGuard } from '@/components/three/ThreeGuard';
import { SushiSvg } from '@/components/three/SushiSvg';
import { ProductImage } from '@/components/ui/ProductImage';
import { Qty } from '@/components/ui/bits';
import type { BoxPiece } from '@/components/three/BuilderScene';
import type { CategoryId, Product, VisualKind } from '@/lib/types';

const BuilderScene = dynamic(() => import('@/components/three/BuilderScene'), {
  ssr: false,
  loading: () => <div className="shimmer h-full w-full rounded-3xl" />,
});
const CAPACITY = 40;

const EXTRA_VISUAL: Record<ExtraKey, VisualKind> = { soy: 'soy', wasabi: 'wasabi', ginger: 'ginger', sauce: 'sauce' };

export function Builder() {
  const t = useT();
  const products = useCatalog((s) => s.products);
  const byId = useCatalog((s) => s.byId);
  const addBox = useCart((s) => s.addBox);
  const notify = useUI((s) => s.notify);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const builderCats = categories.filter((c) => c.inBuilder && products.some((p) => p.inBuilder && p.category === c.id));
  const [cat, setCat] = useState<CategoryId>(builderCats[0]?.id ?? 'rolls');
  // add-ons come from the menu (cheapest active product with that look: soy sauce, wasabi, ginger, sauce)
  const EXTRA_ID = useMemo(() => {
    const pick = (v: VisualKind) => products.filter((p) => p.visual === v).sort((a, b) => unitPrice(a) - unitPrice(b))[0]?.id ?? '';
    return Object.fromEntries((Object.keys(EXTRA_VISUAL) as ExtraKey[]).map((k) => [k, pick(EXTRA_VISUAL[k])])) as Record<ExtraKey, string>;
  }, [products]);
  // the static page has an empty box; the stored one is shown right after load. A product that has left the menu is not counted.
  const [mounted, setMounted] = useState(false);
  const stored = useBox((s) => s.items);
  const extras = useBox((s) => s.extras);
  const items = useMemo(() => (mounted ? stored.filter((i) => byId[i.productId]) : []), [mounted, stored, byId]);
  const setItems = (next: typeof stored | ((prev: typeof stored) => typeof stored)) => useBox.setState((s) => ({ items: typeof next === 'function' ? next(s.items) : next }));
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const sheet = useUI((s) => s.boxSheet);
  const setSheet = (boxSheet: boolean) => useUI.setState({ boxSheet });
  useEffect(() => {
    setMounted(true);
    setWebgl(hasWebGL());
  }, []);

  const list = products.filter((p) => p.inBuilder && p.category === cat);
  const qtyOf = (id: string) => items.find((i) => i.productId === id)?.qty ?? 0;
  const setQty = (id: string, q: number) => {
    if (q > qtyOf(id)) playSound('add');
    setItems((prev) => {
      if (q <= 0) return prev.filter((i) => i.productId !== id);
      if (prev.some((i) => i.productId === id)) return prev.map((i) => (i.productId === id ? { ...i, qty: Math.min(10, q) } : i));
      return [...prev, { productId: id, qty: 1 }];
    });
  };

  const pieces: BoxPiece[] = useMemo(() => {
    const out: BoxPiece[] = [];
    items.forEach(({ productId, qty }) => {
      const p = byId[productId];
      if (!p) return;
      for (let portion = 0; portion < qty; portion++)
        for (let i = 0; i < p.pieces; i++) out.push({ key: `${productId}-${portion}-${i}`, kind: p.visual, label: p.name });
    });
    return out;
  }, [items, byId]);

  const extraLines = (Object.keys(extras) as ExtraKey[]).filter((k) => extras[k] && byId[EXTRA_ID[k]]).map((k) => byId[EXTRA_ID[k]]) as Product[];
  const rollsTotal = items.reduce((s, i) => s + (byId[i.productId] ? unitPrice(byId[i.productId]) * i.qty : 0), 0);
  const extrasTotal = extraLines.reduce((s, p) => s + unitPrice(p), 0);
  const total = rollsTotal + extrasTotal;
  const totalPieces = pieces.length;
  const overflow = Math.max(0, totalPieces - CAPACITY);

  const toCart = () => {
    if (!items.length) return;
    addBox([...items, ...extraLines.map((p) => ({ productId: p.id, qty: 1 }))], t.cart.customBox);
    notify(`${t.cart.customBox} — ${totalPieces} ${t.common.pcs}`);
    setItems([]);
    setCartOpen(true); // takes the place of the summary sheet
  };

  const Summary = (
    <div className="flex h-full flex-col">
      <p className="font-display text-2xl">{t.builder.summary}</p>
      <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-1">
        {items.length === 0 && <p className="rounded-2xl border border-dashed border-ivory/10 p-5 text-center text-sm text-ivory-400">{t.builder.emptyBox}</p>}
        <AnimatePresence initial={false}>
          {items.map((i) => {
            const p = byId[i.productId];
            if (!p) return null;
            return (
              <motion.div key={i.productId} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 40 }} className="rounded-2xl bg-ink-900/70 p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-ivory-400">{p.pieces * i.qty} {t.common.pcs} · {money(unitPrice(p))} / {p.pieces} {t.common.pcs}</p>
                  </div>
                  <button className="text-xs text-ivory-400 hover:text-shu" onClick={() => setQty(p.id, 0)}>{t.common.remove}</button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <Qty small value={i.qty} onChange={(q) => setQty(p.id, q)} />
                  <span className="font-display">{money(unitPrice(p) * i.qty)}</span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="mt-4">
        <p className="label">{t.builder.extras}</p>
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(EXTRA_ID) as ExtraKey[]).map((k) => {
            const p = byId[EXTRA_ID[k]];
            if (!p) return null;
            return (
              <button key={k} onClick={() => useBox.setState((s) => ({ extras: { ...s.extras, [k]: !s.extras[k] } }))} className={cx('flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition', extras[k] ? 'border-sushi/60 bg-sushi/10' : 'border-ivory/10 hover:border-ivory/30')}>
                <span>{extras[k] ? '✓ ' : '+ '}{p.name.split(' (')[0].trim()}</span>
                <span className="text-ivory-400">{money(unitPrice(p))}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-5 space-y-1.5 border-t border-ivory/5 pt-4 text-sm">
        <div className="flex justify-between"><span className="text-ivory-400">{t.builder.totalPieces}</span><span>{totalPieces}</span></div>
        <div className="flex justify-between"><span className="text-ivory-400">Rollar</span><span>{money(rollsTotal)}</span></div>
        <div className="flex justify-between"><span className="text-ivory-400">{t.builder.extras}</span><span>{money(extrasTotal)}</span></div>
        <div className="flex items-baseline justify-between pt-2">
          <span>{t.common.total}</span>
          <motion.span key={total} initial={{ scale: 1.15, color: '#F67626' }} animate={{ scale: 1, color: '#F5F0E8' }} className="font-display text-3xl">{money(total)}</motion.span>
        </div>
      </div>
      <div className="mt-4 flex gap-2">
        <button className="btn-ghost !px-4" onClick={() => setItems([])} disabled={!items.length}>{t.builder.clear}</button>
        <button className="btn-primary flex-1 !py-4" onClick={toCart} disabled={!items.length}>{t.builder.addToCart}</button>
      </div>
    </div>
  );

  return (
    <div className="container-x pb-32 pt-24 md:pb-10 md:pt-28">
      <div className="mb-6 flex flex-col justify-between gap-2 md:flex-row md:items-end">
        <div>
          <BackToMenu />
          <p className="eyebrow mb-2 mt-1">3D sushi qutusu</p>
          <h1 className="h-display text-4xl md:text-5xl">{t.builder.title}</h1>
        </div>
        <p className="max-w-md text-sm text-ivory-400">{t.builder.sub}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:h-[calc(100vh-220px)] lg:min-h-[620px] lg:grid-cols-[300px_1fr_330px]">
        {/* LEFT – product menu */}
        <aside aria-label="Rol seçimi" className="card order-2 flex min-h-0 min-w-0 flex-col p-4 lg:order-1">
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-3 lg:flex-wrap">
            {builderCats.map((c) => (
              <button key={c.id} onClick={() => setCat(c.id)} className={cx('chip !px-3 !py-1.5 text-xs', cat === c.id && 'chip-active')}>{c.name}</button>
            ))}
          </div>
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {list.map((p) => {
              const q = qtyOf(p.id);
              return (
                <div key={p.id} className={cx('flex items-center gap-3 rounded-2xl border p-2 transition', q ? 'border-sushi/40 bg-sushi/5' : 'border-transparent bg-ink-900/60 hover:border-ivory/10')}>
                  <div className="h-14 w-14 shrink-0 rounded-xl bg-ink-900"><ProductImage product={p} /></div>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm font-medium leading-tight">{p.name}</p>
                    <p className="text-xs text-ivory-400">{p.pieces} {t.common.pcs} · {money(unitPrice(p))}</p>
                  </div>
                  {q ? (
                    <Qty small value={q} onChange={(v) => setQty(p.id, v)} />
                  ) : (
                    <button onClick={() => setQty(p.id, 1)} className="hit grid h-9 w-9 place-items-center rounded-full bg-sushi text-lg text-ink transition hover:scale-110" aria-label={`${p.name} əlavə et`}>+</button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>

        {/* CENTER – 3D box */}
        <div className="sticky top-[68px] z-20 order-1 h-[42svh] min-w-0 min-h-[300px] overflow-hidden shadow-[0_20px_40px_-10px_#141516] lg:relative lg:top-0 lg:shadow-none rounded-[2rem] border border-ivory/5 bg-[radial-gradient(ellipse_at_50%_60%,#2a1a0e,#121110_70%)] lg:order-2 lg:h-auto">
          {webgl === true && (
            <ThreeGuard fallback={<BoxFallback pieces={pieces} />}>
              <BuilderScene pieces={pieces} extras={extras} />
            </ThreeGuard>
          )}
          {webgl === false && <BoxFallback pieces={pieces} />}
          <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-ink/80 px-4 py-2 text-sm backdrop-blur">
              <span className="font-display text-xl text-sushi">{totalPieces}</span> <span className="text-ivory-400">{t.common.pieces}</span>
            </span>
            {overflow > 0 && <span className="rounded-full bg-shu/90 px-3 py-2 text-xs">+{overflow} {t.builder.more} (görünüşdə {CAPACITY})</span>}
          </div>
          <div className="pointer-events-none absolute bottom-4 left-1/2 hidden -translate-x-1/2 rounded-full bg-ink/60 px-4 py-1.5 text-[11px] text-ivory-400 backdrop-blur md:block">
            Fırlatmaq üçün sürüşdür · yaxınlaşdırmaq üçün scroll
          </div>
          <div className="absolute bottom-0 left-0 h-1 bg-sushi/80 transition-all duration-500" style={{ width: `${Math.min(100, (totalPieces / CAPACITY) * 100)}%` }} />
        </div>

        {/* RIGHT – summary (desktop) */}
        <aside aria-label="Sifariş xülasəsi" className="card order-3 hidden min-h-0 p-5 lg:block">{Summary}</aside>
      </div>

      {/* mobile sticky summary */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-ivory/10 bg-ink/95 p-4 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-3">
          <button onClick={() => setSheet(true)} className="flex-1 text-left">
            <span className="block text-xs text-ivory-400">{totalPieces} {t.common.pcs} · xülasə ↑</span>
            <span className="font-display text-2xl">{money(total)}</span>
          </button>
          <button className="btn-primary !py-3.5" onClick={toCart} disabled={!items.length}>{t.builder.addToCart}</button>
        </div>
      </div>
      <AnimatePresence>
        {sheet && (
          <motion.div className="fixed inset-0 z-[60] bg-black/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSheet(false)}>
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', damping: 30, stiffness: 280 }} className="pb-safe absolute inset-x-0 bottom-0 h-[80dvh] rounded-t-[2rem] border-t border-ivory/10 bg-ink-800 p-5">
              <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-ivory/20" />
              <div className="h-[calc(100%-20px)]">{Summary}</div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="mt-6 hidden text-center text-xs text-ivory-400 lg:block">
        Hazır setlər üçün <Link href="/menu?cat=sets" className="text-sushi underline">menyuya</Link> baxın.
      </p>
    </div>
  );
}

/** 2D box shown where 3D is not available: same pieces, laid out in a wooden box, never an empty frame. */
function BoxFallback({ pieces }: { pieces: BoxPiece[] }) {
  const shown = pieces.slice(0, CAPACITY);
  return (
    <div className="absolute inset-0 grid place-items-center p-6 pt-16">
      <div className="w-full max-w-md rounded-[1.25rem] border-[10px] border-[#b98a5a] bg-[#1b120c] p-3 shadow-[inset_0_6px_18px_rgba(0,0,0,.6),0_20px_40px_-12px_rgba(0,0,0,.7)]">
        {shown.length ? (
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {shown.map((p) => (
              <SushiSvg key={p.key} kind={p.kind} className="w-full" />
            ))}
          </div>
        ) : (
          <p className="py-10 text-center text-sm text-ivory-400">Qutu boşdur — soldan rol seçin</p>
        )}
      </div>
    </div>
  );
}
