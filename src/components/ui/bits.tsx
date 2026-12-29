'use client';
import type { BadgeId, Product } from '@/lib/types';
import { useT } from '@/i18n';
import { money, cx, SHOW_PLACEHOLDER_BADGES } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';

const badgeStyle: Record<BadgeId, string> = {
  bestseller: 'bg-sushi text-ink',
  popular: 'bg-ivory text-ink',
  new: 'bg-emerald-400 text-[#141516]',
  offer: 'bg-shu text-white',
};

export function Badge({ id }: { id: BadgeId }) {
  const t = useT();
  return <span className={cx('rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider', badgeStyle[id])}>{t.badges[id]}</span>;
}

export function Price({ product, className }: { product: Product; className?: string }) {
  const t = useT();
  const promo = product.promoPrice != null && product.promoPrice > 0 && product.promoPrice < product.price;
  return (
    <span className={cx('inline-flex items-baseline gap-2', className)}>
      <span className="font-display text-2xl text-ivory">{money(unitPrice(product))}</span>
      {promo && <span className="text-sm text-ivory-400 line-through">{money(product.price)}</span>}
      {SHOW_PLACEHOLDER_BADGES && product.isPlaceholder && (
        <span title="Qiymət restoran tərəfindən təsdiqlənməlidir" className="rounded border border-ivory/15 px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-ivory-400">
          {t.common.placeholder}
        </span>
      )}
    </span>
  );
}

export function Qty({ value, onChange, small }: { value: number; onChange: (v: number) => void; small?: boolean }) {
  const s = small ? 'hit-lg h-8 w-8 text-sm' : 'hit h-10 w-10';
  return (
    <div className="inline-flex items-center rounded-full border border-ivory/10 bg-ink-800">
      <button aria-label="Azalt" className={cx(s, 'grid place-items-center rounded-full text-ivory-200 hover:text-sushi')} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span className="min-w-6 text-center text-sm tabular-nums">{value}</span>
      <button aria-label="Artır" className={cx(s, 'grid place-items-center rounded-full text-ivory-200 hover:text-sushi')} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}

export function SectionTitle({ eyebrow, title, jp, children }: { eyebrow: string; title: string; jp?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-10 flex flex-col justify-between gap-6 md:mb-14 md:flex-row md:items-end">
      <div className="relative">
        {jp && <span aria-hidden className="pointer-events-none absolute -left-2 -top-10 font-jp text-7xl text-ivory/[0.04] md:text-8xl">{jp}</span>}
        <p className="eyebrow mb-4">{eyebrow}</p>
        <h2 className="h-display text-4xl md:text-6xl">{title}</h2>
      </div>
      {children}
    </div>
  );
}

export function EmptyBox({ title, sub, children }: { title: string; sub: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <svg viewBox="0 0 120 90" className="mb-6 h-24 w-32 text-ivory/30">
        <rect x="10" y="30" width="100" height="50" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M10 30 L30 8 H90 L110 30" fill="none" stroke="currentColor" strokeWidth="2" />
        <circle cx="60" cy="55" r="12" fill="none" stroke="currentColor" className="text-sushi" strokeWidth="2" strokeDasharray="4 4" />
      </svg>
      <p className="font-display text-2xl">{title}</p>
      <p className="mt-2 max-w-xs text-sm text-ivory-400">{sub}</p>
      {children}
    </div>
  );
}
