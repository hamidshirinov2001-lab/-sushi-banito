'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCake } from '@/store/cake';
import { cx } from '@/lib/format';
import { emptyDesign } from '@/lib/cake';
import { CakePlan } from './CakePlan';

const DEMO = { a: { pieces: 24, visual: 'philadelphia' as const, category: 'rolls', name: '' }, b: { pieces: 18, visual: 'maki' as const, category: 'rolls', name: '' }, c: { pieces: 20, visual: 'dragon' as const, category: 'rolls', name: '' } };
const design = { ...emptyDesign(), ref: 'demo', base: 'gold' as const, items: ['a', 'b', 'c'].map((productId) => ({ productId, qty: 1 })) };

export const demoCake = { design, byId: DEMO };

/** Invitation to the cake builder. Appears only while the owner offers cakes. */
export function CakeTeaser({ slim }: { slim?: boolean }) {
  const on = useCake((s) => Boolean(s.config?.enabled));
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !on) return null;
  return (
    <section className={slim ? 'mt-10' : 'container-x pt-24 md:pt-36'}>
      <Link href="/sushi-cake" className={cx('card grid items-center gap-5 overflow-hidden', slim ? 'grid-cols-[96px_1fr] p-4 md:grid-cols-[150px_1fr] md:p-6' : 'p-6 md:grid-cols-[1fr_1.1fr] md:gap-12 md:p-12')}>
        <CakePlan design={design} byId={DEMO} className={cx('mx-auto w-full', slim ? '' : 'max-w-[380px]')} title="Sushi tort nümunəsi, yuxarıdan sxem" />
        <div className="min-w-0">
          <h2 className={cx('font-display font-extrabold leading-tight', slim ? 'text-lg md:text-2xl' : 'text-[2rem] md:text-5xl')}>Öz Sushi Tortunu Özün Hazırla</h2>
          <p className={cx('mt-2 text-ivory-200', slim ? 'text-sm' : 'md:text-lg')}>Xüsusi gününü öz zövqünə uyğun sushi tortla qeyd et.</p>
          <span className={cx('btn-primary', slim ? 'mt-3 !px-5 !py-2.5' : 'mt-6 min-h-[48px]')}>Tortu yığ →</span>
        </div>
      </Link>
    </section>
  );
}
