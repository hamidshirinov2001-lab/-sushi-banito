'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useT } from '@/i18n';
import { hasWebGL } from '@/components/three/utils';
import { getQuality } from '@/components/three/quality';
import { SoundToggle } from '@/components/ui/SoundToggle';

const HeroScene = dynamic(() => import('@/components/three/HeroScene'), { ssr: false });

/** Shown when WebGL is unavailable: a still, lit composition of the box (no broken canvas). */
function FallbackHero() {
  return (
    <svg viewBox="0 0 600 400" className="absolute left-1/2 top-[42%] w-[min(92vw,760px)] -translate-x-1/2 -translate-y-1/2 md:left-[62%]" aria-hidden>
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
  const [text, setText] = useState(false); // typography is shown right away (LCP); the 3D intro plays behind it
  const [mount3d, setMount3d] = useState(false); // progressive: content first, 3D after the first paint
  const [active, setActive] = useState(true);

  useEffect(() => {
    const ok = hasWebGL();
    setWebgl(ok);
    setText(true);
    // start the 3D scene once the browser is idle after first paint, so text and buttons are usable immediately
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    const go = () => setMount3d(true);
    const weak = getQuality() === 'low';
    const idle = !ok ? 0 : weak ? window.setTimeout(go, 2500) : w.requestIdleCallback ? w.requestIdleCallback(go, { timeout: 1200 }) : window.setTimeout(go, 400);
    const fallback = setTimeout(() => setReady(true), 9000);
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 });
    if (section.current) io.observe(section.current);
    return () => {
      clearTimeout(fallback);
      clearTimeout(idle as number);
      io.disconnect();
    };
  }, []);

  const ease = [0.2, 0.8, 0.2, 1] as const;

  return (
    <section ref={section} className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-[#0b0909]">
      {/* spotlight pool + warm red ambience that come up with the intro */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: text ? 1 : 0 }}
        transition={{ duration: 2.2, ease: 'easeInOut' }}
        className="absolute inset-0 bg-[radial-gradient(ellipse_70%_60%_at_62%_38%,rgba(255,214,170,.18),transparent_60%),radial-gradient(ellipse_90%_70%_at_50%_100%,rgba(144,0,0,.55),transparent_70%)]"
      />
      <motion.div
        initial={{ opacity: 0, scaleY: 0.6 }}
        animate={{ opacity: text ? 0.55 : 0, scaleY: 1 }}
        transition={{ duration: 2.6, ease }}
        className="pointer-events-none absolute left-1/2 top-0 h-[85%] w-[min(70vw,780px)] origin-top -translate-x-1/2 bg-[conic-gradient(from_180deg_at_50%_0%,transparent_158deg,rgba(255,226,190,.16)_172deg,rgba(255,226,190,.22)_180deg,rgba(255,226,190,.16)_188deg,transparent_202deg)] blur-xl md:left-[64%]"
      />
      <div className="pointer-events-none absolute inset-0 opacity-[0.05] [background-image:repeating-linear-gradient(135deg,#fff_0_1px,transparent_1px_16px)]" />

      <div className="absolute inset-0">
        {/* lightweight still: visible instantly, fades out when the 3D scene is ready */}
        <motion.div className="absolute inset-0" initial={{ opacity: 1 }} animate={{ opacity: webgl && ready ? 0 : 1 }} transition={{ duration: 1.2 }} aria-hidden>
          <FallbackHero />
        </motion.div>
        {webgl === true && mount3d && <HeroScene active={active} onReady={() => setReady(true)} />}
      </div>

      {/* legibility gradients */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-ink via-ink/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent" />

      <span className="vertical-jp pointer-events-none absolute right-6 top-32 hidden font-jp text-sm text-kin/70 md:block">寿司 · 一期一会</span>
      <motion.span
        initial={{ opacity: 0 }}
        animate={{ opacity: text ? 1 : 0 }}
        transition={{ delay: 1.6, duration: 1 }}
        className="pointer-events-none absolute left-1/2 top-24 hidden -translate-x-1/2 rounded-full border border-kin/20 bg-ink/40 px-4 py-1.5 text-[11px] uppercase tracking-[0.3em] text-ivory-400 backdrop-blur md:block"
      >
        {t.hero.hover}
      </motion.span>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-28 md:pb-16">
        <div className="container-x flex flex-col items-start justify-between gap-8 md:flex-row md:items-end">
          <div>
            <p
              style={{ animationDelay: '0.05s' }}
              className="css-fade-up mb-5 inline-flex items-center gap-2 rounded-full border border-kin/25 bg-ink/50 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-kin backdrop-blur"
            >
              ● {t.hero.eyebrow} · 2019
            </p>
            <h1 className="h-display text-[11vw] leading-[0.95] drop-shadow-[0_6px_24px_rgba(0,0,0,.5)] md:text-[5.2rem]">
              {['Əsl dadın', 'öz dünyası.'].map((line, i) => (
                <span key={line} className="block overflow-hidden pb-[0.08em]">
                  <span className={`css-rise block ${i ? 'text-sushi' : ''}`} style={{ animationDelay: `${0.15 + i * 0.18}s` }}>
                    {line}
                  </span>
                </span>
              ))}
            </h1>
          </div>
          <div className="css-fade-up pointer-events-auto max-w-sm" style={{ animationDelay: '0.55s' }}>
            <p className="text-[17px] leading-relaxed text-ivory-200">{t.hero.sub}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link href="/menu" className="btn-primary !px-8 !py-4 text-base">
                {t.hero.cta} →
              </Link>
              <Link href="/builder" className="btn-ghost !px-7 !py-4 text-base backdrop-blur">
                {t.hero.cta2}
              </Link>
              <SoundToggle />
            </div>
          </div>
        </div>
      </div>

    </section>
  );
}
