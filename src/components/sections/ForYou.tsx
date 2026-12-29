'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useUI } from '@/store/ui';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { ProductImage } from '@/components/ui/ProductImage';
import { money } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import { reorder } from './MyOrders';

/**
 * Personal suggestions built only from this device's own history (past orders, favourites, recently viewed),
 * topped up with the menu's marked bestsellers in the same categories. Hidden for first-time visitors.
 */
export function ForYou() {
  const orders = useUI((s) => s.orders);
  const favorites = useUI((s) => s.favorites);
  const recent = useUI((s) => s.recent);
  const products = useCatalog((s) => s.products);
  const byId = useCatalog((s) => s.byId);
  const notify = useUI((s) => s.notify);
  const setCartOpen = useUI((s) => s.setCartOpen);
  const [m, setM] = useState(false);
  useEffect(() => {
    setM(true);
  }, []);

  const picks = useMemo(() => {
    const score = new Map<string, number>();
    const bump = (id: string, n: number) => byId[id]?.active && score.set(id, (score.get(id) ?? 0) + n);
    orders.forEach((o) => o.lines.forEach((l) => (l.type === 'product' ? bump(l.productId, 3 * l.qty) : l.type === 'cake' ? l.design.items.forEach((c) => bump(c.productId, c.qty)) : l.components.forEach((c) => bump(c.productId, c.qty)))));
    favorites.forEach((id) => bump(id, 4));
    recent.forEach((id, i) => bump(id, 2 - i * 0.2));
    if (!score.size) return [];
    const cats = new Set([...score.keys()].map((id) => byId[id]?.category));
    products.filter((p) => p.isBestseller && cats.has(p.category) && !score.has(p.id)).forEach((p) => score.set(p.id, 0.5));
    return [...score.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => byId[id]).filter(Boolean);
  }, [orders, favorites, recent, products, byId]);

  if (!m || !picks.length) return null;
  const last = orders[0];

  return (
    <section className="mt-14" aria-labelledby="for-you">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-2">Sizin üçün</p>
          <h2 id="for-you" className="font-display text-2xl font-bold">Sevdikləriniz və oxşarları</h2>
        </div>
        {last && (
          <div className="flex gap-2">
            <button
              className="btn-primary !px-4 !py-2 text-sm"
              onClick={() => {
                const r = reorder(last.lines);
                if (!r.added) return notify('Son sifarişdəki məhsullar artıq menyuda yoxdur');
                notify(r.skipped ? `Səbətə əlavə olundu · ${r.skipped} məhsul artıq yoxdur` : 'Son sifariş səbətə əlavə olundu');
                setCartOpen(true);
              }}
            >
              Son sifarişi təkrarla
            </button>
            <Link href="/orders" className="btn-ghost !px-4 !py-2 text-sm">Sifarişlərim</Link>
          </div>
        )}
      </div>
      <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 md:mx-0 md:px-0">
        {picks.map((p) => (
          <div key={p.id} className="card w-40 shrink-0 overflow-hidden md:w-48">
            <button onClick={() => useUI.getState().openQuickView(p.id)} className="block w-full text-left" aria-label={`${p.name} — ətraflı`}>
              <div className="aspect-square bg-ink-700">
                <ProductImage product={p} className="h-full w-full object-cover" />
              </div>
              <p className="line-clamp-1 px-3 pt-2 text-sm font-semibold">{p.name}</p>
            </button>
            <div className="flex items-center justify-between px-3 pb-3 pt-1">
              <span className="text-sm text-ivory-200">{p.price ? money(unitPrice(p)) : '—'}</span>
              <button
                className="hit-lg grid h-8 w-8 place-items-center rounded-full bg-sushi text-ink transition active:scale-90"
                aria-label={`${p.name} səbətə əlavə et`}
                onClick={() => {
                  useCart.getState().addProduct(p.id);
                  notify(`${p.name} səbətə əlavə olundu`);
                }}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
