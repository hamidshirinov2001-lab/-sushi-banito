'use client';
import { useRef } from 'react';
import { playSound } from '@/lib/sound';
import type { BadgeId, Product } from '@/lib/types';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { cx, money, SHOW_PLACEHOLDER_BADGES } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import { isDiscounted } from '@/lib/menu';
import { Badge } from './bits';
import { Plate } from './Plate';

/** Badges come from the product's own data; none is guessed. */
export const badgesOf = (p: Product): BadgeId[] => [...new Set<BadgeId>([...(p.isBestseller ? (['bestseller'] as const) : []), ...p.badges])];

/** Discount in whole percent, only when a lower promotional price is stored for the product. */
export const discountOf = (p: Product) => (isDiscounted(p) ? Math.round((1 - p.promoPrice! / p.price) * 100) : 0);

export function ProductCard({ product, priority }: { product: Product; priority?: boolean }) {
  const t = useT();
  // selectors, not whole stores: a change in the cart re-renders only the card it is about
  const line = useCart((s) => s.lines.find((l) => l.type === 'product' && l.productId === product.id));
  const fav = useUI((s) => s.favorites.includes(product.id));
  const { openQuickView, toggleFavorite, notify } = useUI.getState();
  const addedAt = useRef(0);
  const qty = line?.qty ?? 0;
  const badges = badgesOf(product);
  const off = discountOf(product);
  const open = () => openQuickView(product.id);

  const add = () => {
    addedAt.current = Date.now();
    useCart.getState().addProduct(product.id);
    playSound('add');
    notify(`${product.name} — ${t.common.added}`);
  };
  const step = (d: number) => {
    // "+" turns into − n + under the finger: the second half of an accidental double tap is not an order for two
    if (!line || Date.now() - addedAt.current < 400) return;
    useCart.getState().setQty(line.key, qty + d);
  };

  return (
    <article className="dish relative flex h-full flex-col">
      <button type="button" onClick={open} tabIndex={-1} aria-label={`${product.name}, ətraflı`} className="group block w-[78%] max-w-[210px]">
        <Plate product={product} priority={priority} sizes="(max-width: 768px) 38vw, 210px" className="transition-transform duration-200 [@media(hover:hover)]:group-hover:scale-[1.03]" />
      </button>
      {(badges.length > 0 || off > 0) && (
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {off > 0 && <span className="rounded-full bg-shu px-2 py-0.5 text-[11px] font-semibold text-white">−{off}%</span>}
          {badges.map((b) => <Badge key={b} id={b} />)}
        </div>
      )}
      <button
        type="button"
        onClick={() => toggleFavorite(product.id)}
        aria-pressed={fav}
        aria-label={`${product.name}: seçilmişlərə əlavə et`}
        className={cx('hit-lg absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full text-lg leading-none transition-colors', fav ? 'text-sushi' : 'text-ivory-400 hover:text-ivory')}
      >
        {fav ? '♥' : '♡'}
      </button>
      <h3 className="mt-2.5 text-[15px] font-semibold leading-tight md:text-base">
        <button type="button" onClick={open} className="line-clamp-2 text-left hover:text-sushi">{product.name}</button>
      </h3>
      <div className="mt-auto flex min-h-[48px] items-end justify-between gap-1 pt-1">
        <p className="min-w-0 text-[13px] leading-tight text-ivory-400">
          <strong className="block whitespace-nowrap text-base font-semibold text-ivory">{money(unitPrice(product))}</strong>
          {off > 0 && <s className="mr-1.5 whitespace-nowrap">{money(product.price)}</s>}
          {product.pieces > 0 && <span className="whitespace-nowrap">{product.pieces} {t.common.pcs}</span>}
          {SHOW_PLACEHOLDER_BADGES && product.isPlaceholder && <span title="Qiymət restoran tərəfindən təsdiqlənməlidir"> {t.common.placeholder}</span>}
        </p>
        {qty > 0 ? (
          <div className="flex h-11 shrink-0 items-center rounded-full bg-sushi text-ink" role="group" aria-label={`${product.name} sayı`}>
            <button type="button" onClick={() => step(-1)} aria-label={`${product.name}: azalt`} className="h-11 w-7 rounded-full text-xl min-[375px]:w-8 min-[400px]:w-9">−</button>
            <span className="min-w-4 text-center text-[15px] min-[375px]:min-w-5 font-semibold tabular-nums" aria-live="polite">{qty}</span>
            <button type="button" onClick={() => step(1)} aria-label={`${product.name}: artır`} className="h-11 w-7 rounded-full text-xl min-[375px]:w-8 min-[400px]:w-9">+</button>
          </div>
        ) : (
          <button type="button" onClick={add} aria-label={`${product.name} səbətə at`} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sushi text-2xl leading-none text-ink transition active:scale-90 [@media(hover:hover)]:hover:bg-sushi-300">+</button>
        )}
      </div>
    </article>
  );
}
