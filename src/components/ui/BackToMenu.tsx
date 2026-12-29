'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { menuPlace, resumeMenu } from '@/lib/menuReturn';
import { cx } from '@/lib/format';

/** Goes back to the menu as it was left: same category, search, filters and position. */
export function BackToMenu({ className, onLeave, children = '← Menyuya qayıt' }: { className?: string; onLeave?: () => void; children?: React.ReactNode }) {
  const router = useRouter();
  return (
    <Link
      href="/menu"
      className={cx(className ?? 'inline-flex min-h-[44px] items-center text-sm font-semibold text-ivory-200 underline-offset-4 hover:text-ivory hover:underline')}
      onClick={(e) => {
        if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        onLeave?.();
        resumeMenu();
        const place = menuPlace();
        if (!place) return;
        e.preventDefault();
        router.push(place.url);
      }}
    >
      {children}
    </Link>
  );
}
