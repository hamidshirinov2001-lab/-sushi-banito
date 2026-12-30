'use client';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { useCake } from '@/store/cake';
import { useT } from '@/i18n';
import { cx } from '@/lib/format';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

export function Header() {
  const t = useT();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const count = useCart((s) => s.lines.reduce((n, l) => n + l.qty, 0));
  const setCartOpen = useUI((s) => s.setCartOpen);
  const lastOrder = useUI((s) => s.lastOrder);
  const activeTrack = lastOrder?.trackToken && Date.now() - (lastOrder.at ?? 0) < 864e5 ? lastOrder.trackToken : null;
  const cakes = useCake((s) => Boolean(s.config?.enabled));
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  if (pathname?.startsWith('/admin')) return null;

  const links: { href: string; label: string; wide?: boolean; /** no room on tablets: the section is right below "Çatdırılma" */ tight?: boolean }[] = [
    { href: '/menu', label: t.nav.menu },
    { href: '/builder', label: t.nav.builder },
    ...(mounted && cakes ? [{ href: '/sushi-cake', label: 'Sushi tort', wide: true }] : []),
    { href: '/#sets', label: t.nav.sets },
    { href: '/#delivery', label: t.nav.delivery },
    { href: '/#branches', label: t.nav.branches, tight: true },
  ];

  return (
    <header
      className={cx(
        'fixed inset-x-0 top-0 z-50 transition-all duration-500',
        scrolled ? 'border-b border-ivory/5 bg-ink/75 py-3 backdrop-blur-xl' : 'py-5'
      )}
    >
      <div className="container-x flex items-center justify-between">
        <Link href="/" className="shrink-0">
          <Logo tight={Boolean(mounted && activeTrack)} />
        </Link>
        <nav className="hidden items-center gap-4 md:flex lg:gap-8">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cx('min-h-[44px] items-center whitespace-nowrap text-sm text-ivory-200 transition hover:text-ivory', pathname === l.href && 'text-sushi', l.wide ? 'hidden xl:inline-flex' : l.tight ? 'hidden lg:inline-flex' : 'inline-flex')}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {mounted && activeTrack && (
            <Link href={`/track?t=${activeTrack}`} className="flex items-center gap-2 rounded-full border border-leaf/40 bg-leaf/10 px-3 py-2 text-xs font-semibold text-leaf transition hover:bg-leaf/20">
              <span className="h-2 w-2 animate-pulse rounded-full bg-leaf" />
              <span className="hidden sm:inline">Sifarişim</span>
              {lastOrder?.orderNumber ? `№${lastOrder.orderNumber}` : ''}
            </Link>
          )}
          <ThemeToggle className="hidden md:grid" />
          <Link href="/favorites" className="hidden h-11 w-11 place-items-center rounded-full border border-ivory/10 text-ivory-200 transition hover:border-ivory/40 md:grid" aria-label={t.nav.favorites}>
            ♡
          </Link>
          <a href="tel:+994519759038" className="hidden rounded-full border border-ivory/10 px-4 py-2.5 whitespace-nowrap text-sm text-ivory-200 transition hover:border-ivory/40 xl:block">
            +994 51 975 90 38
          </a>
          <button onClick={() => setCartOpen(true)} className="btn-primary !px-5 !py-2.5 max-[379px]:!px-3.5">
            <span>{t.nav.cart}</span>
            <motion.span key={mounted ? count : 0} initial={{ scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 14 }} className="grid h-6 min-w-6 place-items-center rounded-full bg-ink px-1.5 text-xs text-sushi">{mounted ? count : 0}</motion.span>
          </button>
        </div>
      </div>
    </header>
  );
}
