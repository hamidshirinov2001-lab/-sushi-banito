'use client';
import { useEffect, useRef } from 'react';
import { cx } from '@/lib/format';

export interface Tab { id: string; label: string }

/** One scrollable row of categories; the chosen one is underlined and kept in view. */
export function CategoryTabs({ tabs, value, onChange, label }: { tabs: Tab[]; value: string; onChange: (id: string) => void; label: string }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const r = row.current;
    const b = r?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (r && b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [value]);
  return (
    <div ref={row} role="group" aria-label={label} className="no-scrollbar relative flex gap-5 overflow-x-auto md:gap-7">
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          aria-pressed={value === t.id}
          onClick={() => onChange(t.id)}
          className={cx('min-h-[46px] min-w-[44px] shrink-0 whitespace-nowrap border-b-[3px] text-[15px] transition-colors focus-visible:outline-offset-[-3px]', value === t.id ? 'border-sushi font-semibold text-ivory' : 'border-transparent font-medium text-ivory-400 hover:text-ivory')}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
