'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { hasWebGL, whenScrollIdle } from '@/components/three/utils';
import { getQuality } from '@/components/three/quality';
import { SoundToggle } from '@/components/ui/SoundToggle';

const HeroScene = dynamic(() => import('@/components/three/HeroScene'), { ssr: false });

/** Shown when WebGL is unavailable: a still, lit composition of the box (no broken canvas). */
function FallbackHero() {
  return (
    <svg viewBox="0 0 600 400" className="absolute left-1/2 top-[28%] w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 md:left-[72%] md:top-[46%] md:w-[min(44vw,620px)]" aria-hidden>
      <defs>
        <radialGradient id="fg-glow" cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#ffd9a8" stopOpacity=".28" />
          <stop offset="1" stopColor="#ffd9a8" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="fg-wood" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#d2a675" />
          <stop offset="1" stopColor="#9c7048" />
        </linearGradient>
      </defs>
      <ellipse cx="300" cy="300" rx="290" ry="70" fill="url(#fg-glow)" />
      <path d="M90 200 L510 200 L540 300 L60 300 Z" fill="url(#fg-wood)" />
      <path d="M90 200 L510 200" stroke="#c9a35b" strokeWidth="2" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(${130 + i * 68} 245)`}>
          <ellipse rx="30" ry="18" fill={i % 2 ? '#ee5f2c' : '#d99a45'} />
          <ellipse rx="24" ry="14" fill="#efe8da" />
          <ellipse rx="11" ry="6.5" fill="#121a11" />
          <ellipse rx="8" ry="4.5" fill={i % 3 ? '#f7f2e6' : '#f28b5a'} />
        </g>
      ))}
    </svg>
  );
}

export function Hero() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false); // 3D canvas is up → fade the lightweight still out
  const [mount3d, setMount3d] = useState(false); // progressive: content first, 3D after the first paint
  const [active, setActive] = useState(true);

  useEffect(() => {
    const ok = hasWebGL();
    setWebgl(ok);
    // start the 3D scene once the browser is idle after first paint, so text and buttons are usable immediately
    const go = () => setMount3d(true);
    const weak = getQuality() === 'low';
    // the scene is created only while the page is not being scrolled, and later on weak devices
    let cancelIdle = () => {};
    const idle = !ok ? 0 : window.setTimeout(() => (cancelIdle = whenScrollIdle(go, 300)), weak ? 2000 : 150);
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 });
    if (section.current) io.observe(section.current);
    return () => {
      clearTimeout(idle as number);
      cancelIdle();
      io.disconnect();
    };
  }, []);

  return (
    <section ref={section} className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-[#0b0909]">
      {/* static light: one warm pool behind the set, a low red glow from the brand colour (no blur filters, no animation) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_34%,rgba(255,214,170,.14),transparent_62%),radial-gradient(ellipse_90%_60%_at_50%_105%,rgba(144,0,0,.45),transparent_70%)] md:bg-[radial-gradient(ellipse_48%_60%_at_66%_40%,rgba(255,214,170,.16),transparent_62%),radial-gradient(ellipse_80%_60%_at_70%_110%,rgba(144,0,0,.45),transparent_70%)]" />

      <div className="absolute inset-0">
        {/* lightweight still: visible instantly, fades out when the 3D scene is ready */}
        <div className={`absolute inset-0 transition-opacity duration-700 ${webgl && ready ? 'opacity-0' : 'opacity-100'}`} aria-hidden>
          <FallbackHero />
        </div>
        {/* created only if the hero is on screen at that moment; kept (paused) once created */}
        {webgl === true && mount3d && (active || ready) && <HeroScene active={active} onReady={() => setReady(true)} />}
      </div>

      {/* legibility: text sits on the dark side of the frame */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-ink via-ink/75 to-transparent md:h-[45%]" />
      <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[55%] bg-gradient-to-r from-[#0b0909] via-[#0b0909]/70 to-transparent md:block" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/70 to-transparent" />

      {/* film-credit details: thin gold rules and a vertical title, like the opening card of a film */}
      <div className="pointer-events-none absolute inset-x-0 top-[84px] hidden md:block">
        <div className="container-x flex items-center gap-4 text-[11px] uppercase tracking-[0.35em] text-ivory-400">
          <span className="font-jp text-kin">一</span>
          <span className="h-px w-16 bg-kin/50" />
          <span>Bakı · 2019-dan</span>
        </div>
      </div>
      <span className="vertical-jp pointer-events-none absolute right-6 top-32 hidden font-jp text-sm text-kin/60 md:block">寿司 · 一期一会</span>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-28 md:inset-y-0 md:flex md:items-center md:pb-0">
        <div className="container-x">
          <div className="max-w-xl md:max-w-[44rem]">
            <p className="hero-in mb-5 inline-flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-kin" style={{ animationDelay: '0.05s' }}>
              <span className="h-px w-8 bg-kin" /> {t.hero.eyebrow}
            </p>
            {/* the headline is the LCP element: painted at once, only a short transform settles it (no opacity, no blur) */}
            <h1 className="h-display text-[12.5vw] leading-[0.92] md:text-[4rem] lg:text-[4.4rem] xl:text-[5.4rem]">
              <span className="hero-rise block whitespace-nowrap">Əsl dadın</span>
              <span className="hero-rise block whitespace-nowrap text-sushi" style={{ animationDelay: '0.08s' }}>öz dünyası.</span>
            </h1>
            <p className="hero-in mt-6 max-w-md text-[17px] leading-relaxed text-ivory-200 md:text-lg" style={{ animationDelay: '0.15s' }}>
              {t.hero.sub}
            </p>
            <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-3">
              <Link href="/menu" prefetch className="btn-primary min-h-[52px] !px-8 text-base">
                {t.hero.cta} →
              </Link>
              <Link href="/builder" className="btn-ghost min-h-[52px] !px-7 text-base">
                {t.hero.cta2}
              </Link>
              <SoundToggle />
            </div>
          </div>
        </div>
      </div>

      {/* scroll cue */}
      <div className="pointer-events-none absolute bottom-24 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-ivory-400 md:bottom-8 md:flex">
        <span>Kəşf et</span>
        <span className="h-10 w-px bg-gradient-to-b from-kin to-transparent" />
      </div>
    </section>
  );
}
