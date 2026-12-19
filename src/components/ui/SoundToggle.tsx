'use client';
import { useEffect, useState } from 'react';
import { useSound, playSound } from '@/lib/sound';

/** Sound is off by default; nothing plays until the visitor switches it on here. */
export function SoundToggle({ className = '' }: { className?: string }) {
  const { on, toggle } = useSound();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const active = mounted && on;
  return (
    <button
      type="button"
      onClick={() => {
        toggle();
        if (!on) setTimeout(() => playSound('section'), 30);
      }}
      aria-pressed={active}
      aria-label={active ? 'Səsi söndür' : 'Səsi aç'}
      title={active ? 'Səsi söndür' : 'Səsi aç'}
      className={`grid h-12 w-12 place-items-center rounded-full border border-ivory/15 bg-ink/40 text-ivory-200 backdrop-blur transition hover:border-kin/50 hover:text-kin ${className}`}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M11 5 6 9H3v6h3l5 4z" />
        {active ? (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        ) : (
          <path d="m16 9 5 6m0-6-5 6" />
        )}
      </svg>
    </button>
  );
}
