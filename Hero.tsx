'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useT } from '@/i18n';
import { hasWebGL } from '@/components/three/utils';

const HeroScene = dynamic(() => import('@/components/three/HeroScene'), { ssr: false });

function FallbackHero() {
  return (
    <svg viewBox="0 0 600 400" className="absolute left-1/2 top-[46%] w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2" aria-hidden>
      <defs>
        <radialGradient id="g" cx="50%" cy="60%" r="60%">
          <stop offset="0" stopColor="#F67626" stopOpacity=".25" />
          <stop offset="1" stopColor="#F67626" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="300" cy="300" rx="280" ry="60" fill="url(#g)" />
      <path d="M90 200 L510 200 L540 300 L60 300 Z" fill="#161514" stroke="#c9a35b" strokeOpacity=".4" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i} transform={`translate(${130 + i * 68} 245)`}>
          <ellipse rx="30" ry="18" fill={i % 2 ? '#f26a2e' : '#c98a3a'} />
          <ellipse rx="24" ry="14" fill="#efe8da" />
          <ellipse rx="10" ry="6" fill="#141b16" />
          <ellipse rx="8" ry="4.5" fill="#f28b24" />
        </g>
      ))}
    </svg>
  );
}

export function Hero() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(true);

  useEffect(() => {
    const ok = hasWebGL();
    setWebgl(ok);
    if (!ok) setReady(true);
    const fallback = setTimeout(() => setReady(true), 4500);
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 });
    if (section.current) io.observe(section.current);
    return () => {
      clearTimeout(fallback);
      io.disconnect();
    };
  }, []);

  return (
    <section ref={section} className="relative h-[100svh] min-h-[640px] w-full overflow-hidden">
      {/* ambient background */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_55%_40%,#B31212_0%,#900000_45%,#5a0000_100%)]" />
      {/* orange sun — the circle from the logo */}
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={ready ? { scale: 1, opacity: 1 } : {}}
        transition={{ duration: 1.4, ease: [0.2, 0.8, 0.2, 1] }}
        className="absolute left-1/2 top-[38%] aspect-square w-[105vw] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_40%_35%,#FF8A3D,#F67626_55%,#D85A12)] shadow-[0_0_120px_10px_rgba(246,118,38,.35)] md:left-[60%] md:top-[44%] md:w-[min(52vw,660px)]"
      />
      <div className="pointer-events-none absolute inset-0 opacity-[0.07] [background-image:repeating-linear-gradient(135deg,#000_0_2px,transparent_2px_14px)]" />

      <div className="absolute inset-0">
        {webgl === true && <HeroScene active={active} onReady={() => setTimeout(() => setReady(true), 500)} />}
        {webgl === false && <FallbackHero />}
      </div>

      {/* legibility gradients */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[52%] bg-gradient-to-t from-ink via-shu-900/80 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-shu-900/70 to-transparent" />

      <span className="vertical-jp pointer-events-none absolute right-6 top-32 hidden font-jp text-sm text-ivory/60 md:block">寿司 · 一期一会</span>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: ready ? 1 : 0 }}
        transition={{ delay: 3.2 }}
        className="pointer-events-none absolute left-1/2 top-24 hidden -translate-x-1/2 rounded-full border border-ivory/10 bg-ink/40 px-4 py-1.5 text-[11px] uppercase tracking-[0.3em] text-ivory-400 backdrop-blur md:block"
      >
        {t.hero.hover}
      </motion.span>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-28 md:pb-16">
        <div className="container-x flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <motion.div initial={{ opacity: 0, y: 40 }} animate={ready ? { opacity: 1, y: 0 } : {}} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.6 }}>
            <p className="mb-5 inline-flex items-center gap-2 rounded-full bg-ink/40 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-leaf backdrop-blur">● {t.hero.eyebrow} · 2019</p>
            <h1 className="h-display text-[11vw] leading-[0.92] drop-shadow-[0_6px_24px_rgba(0,0,0,.45)] md:text-[5.6rem]">
              Your Sushi.
              <br />
              <span className="text-sushi">Your Moment.</span>
            </h1>
            <p className="mt-4 text-lg font-semibold text-ivory md:text-2xl">{t.hero.titleAz}</p>
          </motion.div>
          <motion.div
            className="pointer-events-auto max-w-sm"
            initial={{ opacity: 0, y: 30 }}
            animate={ready ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 1, ease: [0.2, 0.8, 0.2, 1], delay: 0.9 }}
          >
            <p className="text-[15px] leading-relaxed text-ivory-200">{t.hero.sub}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/builder" className="btn-primary !px-7 !py-4 text-base">
                {t.hero.cta} →
              </Link>
              <Link href="/menu" className="btn-ghost !px-7 !py-4 text-base backdrop-blur">
                {t.hero.cta2}
              </Link>
            </div>
          </motion.div>
        </div>
      </div>

      {/* preloader */}
      <AnimatePresence>
        {!ready && (
          <motion.div className="absolute inset-0 z-20 grid place-items-center bg-shu" exit={{ opacity: 0 }} transition={{ duration: 0.8 }}>
            <div className="flex flex-col items-center gap-6">
              <motion.img src="/brand/logo-trim.png" alt="Sushi Banito" className="h-44 w-auto" animate={{ scale: [1, 1.05, 1] }} transition={{ repeat: Infinity, duration: 1.6 }} />
              <div className="h-px w-40 overflow-hidden bg-ivory/10">
                <motion.div className="h-full w-1/3 bg-sushi" animate={{ x: ['-100%', '300%'] }} transition={{ repeat: Infinity, duration: 1.2, ease: 'easeInOut' }} />
              </div>
              <p className="font-jp text-xs tracking-[0.5em] text-ivory/40">準備中</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
