'use client';
import { useRef } from 'react';
import type { Product } from '@/lib/types';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useHydrated } from './useHydrated';
import { playSound } from '@/lib/sound';
import { cx } from '@/lib/format';

const TONE = {
  ivory: 'bg-[#f0e7d8] text-[#17171a] [@media(hover:hover)]:hover:bg-white',
  red: 'bg-shu text-white [@media(hover:hover)]:hover:bg-shu-400',
};

/** Puts a product straight into the cart, then turns into − n +. The live cart is the only source of the number. */
export function BuyButton({ product, compact, tone = 'ivory', className }: { product: Product; compact?: boolean; tone?: keyof typeof TONE; className?: string }) {
  const ready = useHydrated();
  const line = useCart((s) => s.lines.find((l) => l.type === 'product' && l.productId === product.id));
  const addedAt = useRef(0);
  const qty = ready ? (line?.qty ?? 0) : 0;
  const add = () => {
    addedAt.current = Date.now();
    useCart.getState().addProduct(product.id);
    playSound('add');
    useUI.getState().notify(`${product.name} səbətə əlavə olundu`);
  };
  const step = (d: number) => {
    // the second half of an accidental double tap is not an order for two
    if (!line || Date.now() - addedAt.current < 400) return;
    useCart.getState().setQty(line.key, qty + d);
  };
  if (qty > 0)
    return (
      <div role="group" aria-label={`${product.name} sayı`} className={cx('inline-flex h-12 shrink-0 items-center justify-between rounded-full', TONE[tone], compact ? 'w-[112px]' : 'min-w-[148px]', className)}>
        <button type="button" onClick={() => step(-1)} aria-label={`${product.name}: azalt`} className="h-12 w-11 rounded-full text-xl">−</button>
        <span className="min-w-5 text-center font-semibold tabular-nums" aria-live="polite">{qty}</span>
        <button type="button" onClick={() => step(1)} aria-label={`${product.name}: artır`} className="h-12 w-11 rounded-full text-xl">+</button>
      </div>
    );
  return (
    <button type="button" onClick={add} aria-label={`${product.name} səbətə at`} className={cx('inline-flex h-12 shrink-0 items-center justify-center rounded-full font-semibold transition active:scale-95', TONE[tone], compact ? 'w-12 text-2xl leading-none' : 'min-w-[148px] px-6 text-[15px]', className)}>
      {compact ? '+' : 'Səbətə at'}
    </button>
  );
}
