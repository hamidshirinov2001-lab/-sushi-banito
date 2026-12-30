'use client';
import Link from 'next/link';
import { useEffect } from 'react';
import type { Product } from '@/lib/types';
import { cx, money } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import { discountOf } from '@/components/ui/ProductCard';

/** Section heading: one line of type, and the way on to the full list. */
export function Head({ title, text, href, link, light }: { title: string; text?: string; href?: string; link?: string; light?: boolean }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-3 md:mb-10">
      <div className="max-w-2xl">
        <h2 className="text-balance font-display text-[1.85rem] font-extrabold leading-[1.08] tracking-[-0.02em] md:text-[2.9rem]">{title}</h2>
        {text && <p className={cx('mt-2.5 text-[15px] leading-relaxed md:text-base', light ? 'text-[#17171a]/75' : 'text-ivory-400')}>{text}</p>}
      </div>
      {href && (
        <Link href={href} className={cx('inline-flex min-h-[44px] items-center border-b text-[15px] font-semibold transition', light ? 'border-[#17171a]/30 hover:border-[#900000] hover:text-[#900000]' : 'border-ivory/30 hover:border-ivory')}>
          {link}
        </Link>
      )}
    </div>
  );
}

/** The price that is charged; the former one is struck through only while a real promotional price runs. */
export function PriceLine({ product, big, className }: { product: Product; big?: boolean; className?: string }) {
  const off = discountOf(product);
  return (
    <p className={cx('flex flex-wrap items-baseline gap-x-2.5', className)}>
      <strong className={cx('whitespace-nowrap font-display font-bold tabular-nums', big ? 'text-2xl md:text-[1.75rem]' : 'text-[17px]')}>{money(unitPrice(product))}</strong>
      {off > 0 && <><span className="sr-only">əvvəlki qiymət</span><s className="whitespace-nowrap text-sm opacity-70">{money(product.price)}</s></>}
    </p>
  );
}

/** One observer for every `.rv` element: a short rise (movement only, never hidden) when it first enters the screen. */
export function RevealRoot() {
  useEffect(() => {
    const root = document.getElementById('home');
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('rv-in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -6% 0px' });
    // anything already on screen, or above it after a back navigation, is in place straight away
    const take = () => root.querySelectorAll<HTMLElement>('.rv:not(.rv-in)').forEach((e) => (e.getBoundingClientRect().top < window.innerHeight ? e.classList.add('rv-in') : io.observe(e)));
    take();
    document.documentElement.classList.add('rv-armed');
    // cards that arrive later (fresh menu, banners, the cake offer)
    const mo = new MutationObserver(take);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
      document.documentElement.classList.remove('rv-armed');
    };
  }, []);
  return null;
}
