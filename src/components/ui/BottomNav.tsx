'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { cx, money } from '@/lib/format';
import { useCartView } from '@/lib/useCartView';

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
);

/** App-like bottom navigation for mobile */
export function BottomNav() {
  const t = useT();
  const pathname = usePathname();
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const setCartOpen = useUI((s) => s.setCartOpen);
  const { totals } = useCartView();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (pathname?.startsWith('/admin') || pathname?.startsWith('/builder') || pathname?.startsWith('/sushi-cake') || pathname?.startsWith('/checkout')) return null;

  const items = [
    { href: '/', label: t.nav.home, d: 'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z' },
    { href: '/menu', label: t.nav.menu, d: 'M4 6h16M4 12h16M4 18h10' },
    { href: '/builder', label: t.nav.builder, d: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8' },
    { href: '/favorites', label: t.nav.favorites, d: 'M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z' },
  ];

  const showBar = mounted && count > 0 && (pathname === '/' || pathname?.startsWith('/menu') || pathname?.startsWith('/favorites'));
  return (
    <>
    {/* one-tap path to checkout once something is in the cart */}
    {showBar && (
      <div role="region" aria-label="Səbət xülasəsi" className="contents">
      <Link
        href="/checkout"
        className="pb-safe-bar fixed inset-x-3 bottom-[68px] z-50 flex items-center justify-between gap-3 rounded-2xl bg-sushi px-4 py-3 text-sm font-semibold text-ink shadow-glow active:scale-[0.98] md:hidden"
      >
        <span>{count} məhsul · {money(totals.subtotal)}</span>
        <span>Sifarişi rəsmiləşdir →</span>
      </Link>
      </div>
    )}
    <nav aria-label="Əsas naviqasiya" className="pb-safe fixed inset-x-0 bottom-0 z-50 border-t border-ivory/10 bg-ink/90 backdrop-blur-xl md:hidden">
      <div className="grid grid-cols-5">
        {items.map((i) => (
          <Link key={i.href} href={i.href} aria-current={pathname === i.href ? 'page' : undefined} className={cx('flex flex-col items-center gap-1 py-2.5 text-[11px]', pathname === i.href ? 'text-sushi' : 'text-ivory-400')}>
            <Icon d={i.d} />
            {i.label}
          </Link>
        ))}
        <button onClick={() => setCartOpen(true)} aria-label={`${t.nav.cart}${mounted && count ? `, ${count} məhsul` : ''}`} className="relative flex flex-col items-center gap-1 py-2.5 text-[11px] text-ivory-400">
          <Icon d="M5 7h14l-1.5 12h-11zM9 7a3 3 0 016 0" />
          {t.nav.cart}
          {mounted && count > 0 && (
            <span className="absolute right-[22%] top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-sushi px-1 text-[10px] font-bold text-ink">{count}</span>
          )}
        </button>
      </div>
    </nav>
    </>
  );
}
