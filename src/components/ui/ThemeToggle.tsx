'use client';
import { usePathname } from 'next/navigation';
import { isThemed, useTheme, useToggleTheme } from '@/lib/theme';
import { cx } from '@/lib/format';

/** Light/dark switch. Hidden on the pages that are always dark. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useTheme();
  const toggle = useToggleTheme();
  const path = usePathname();
  if (!isThemed(path)) return null;
  const dark = theme === 'dark';
  return (
    <button type="button" onClick={toggle} aria-label={dark ? 'Açıq rejimə keç' : 'Tünd rejimə keç'} className={cx('h-11 w-11 shrink-0 place-items-center rounded-full border border-ivory/15 text-ivory-200 transition-colors hover:border-ivory/40', className)}>
      <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        {dark ? <path d="M12 7.5a4.5 4.5 0 100 9 4.5 4.5 0 000-9zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /> : <path d="M20 14.2A8 8 0 019.8 4 8 8 0 1020 14.2z" />}
      </svg>
    </button>
  );
}
