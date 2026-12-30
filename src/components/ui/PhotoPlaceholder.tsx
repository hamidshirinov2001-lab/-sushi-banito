import type { VisualKind } from '@/lib/types';
import { cx } from '@/lib/format';

/* One quiet line drawing per kind of dish. It says "no photo yet" and never looks like a picture of the product. */
const roll = <><circle cx="50" cy="50" r="26" /><circle cx="50" cy="50" r="19" /><circle cx="50" cy="50" r="7" /></>;
const bowl = <><path d="M22 48h56a28 28 0 0 1-56 0Z" /><path d="M38 76h24M34 38c4-5 0-8 4-13M49 38c4-5 0-8 4-13M64 38c4-5 0-8 4-13" /></>;
const SHAPES = {
  set: <><rect x="16" y="28" width="68" height="44" rx="6" />{[31, 50, 69].flatMap((x) => [41, 59].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="6.5" />))}</>,
  roll,
  burger: <><path d="M24 46c0-12 11-19 26-19s26 7 26 19Z" /><path d="M22 53h56M26 60h48v3a9 9 0 0 1-9 9H35a9 9 0 0 1-9-9Z" /></>,
  bowl,
  drink: <><path d="M34 32h32l-4 44H38Z" /><path d="M37 48h26M52 32l5-13h8" /></>,
  sauce: <><ellipse cx="50" cy="46" rx="28" ry="10" /><path d="M22 46c0 14 12 22 28 22s28-8 28-22" /></>,
  plate: <><circle cx="50" cy="50" r="28" /><circle cx="50" cy="50" r="18" /></>,
};
const KIND: Partial<Record<VisualKind, keyof typeof SHAPES>> = {
  set: 'set', burger: 'burger', noodles: 'bowl', drink: 'drink', soy: 'sauce', sauce: 'sauce', wasabi: 'sauce', ginger: 'sauce',
  snack: 'plate', edamame: 'plate', nigiri: 'plate', 'tempura-shrimp': 'plate',
};

export function PhotoPlaceholder({ kind, label, className, ref }: { kind: VisualKind; label?: string; className?: string; ref?: React.Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} data-no-photo="" className={cx('grid h-full w-full place-items-center text-ivory', className)}>
      <svg viewBox="0 0 100 100" className="h-full max-h-[190px] w-full opacity-40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{SHAPES[KIND[kind] ?? 'roll']}</svg>
    </span>
  );
}
