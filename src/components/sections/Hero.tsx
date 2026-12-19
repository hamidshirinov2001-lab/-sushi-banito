'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useT } from '@/i18n';
import { hasWebGL, whenUserIdle } from '@/components/three/utils';
import { ThreeGuard } from '@/components/three/ThreeGuard';
import { getQuality } from '@/components/three/quality';
import { SoundToggle } from '@/components/ui/SoundToggle';

const HeroScene = dynamic(() => import('@/components/three/HeroScene'), { ssr: false });
type HeroFrame = { x0: number; x1: number; y0: number; y1: number };

/** Shown when WebGL is unavailable: a still, lit composition of the box (no broken canvas). */
function FallbackHero({ frame }: { frame?: React.CSSProperties }) {
  // a still of this site's own 3D set (rendered from the same scene, not a photo): shown until the 3D is up,
  // and for good on devices without WebGL2. Before the free frame is measured it sits in the usual spot
  // (above the text on phones, right of it on wide screens); after that exactly where the 3D set will appear.
  // The <img> element itself never changes, so the browser paints it once (no second "largest paint").
  return (
    <div
      className="absolute left-[3%] top-[9%] h-[38%] w-[94%] md:left-[57%] md:top-[9%] md:h-[84%] md:w-[40.5%]"
      style={frame}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/hero/set-still-840.webp"
        srcSet="/hero/set-still-420.webp 420w, /hero/set-still-640.webp 640w, /hero/set-still-840.webp 840w"
        sizes="(min-width: 768px) 40vw, 70vw"
        width={840}
        height={1052}
        alt=""
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-contain [filter:drop-shadow(0_28px_30px_rgba(0,0,0,.6))]"
      />
    </div>
  );
}

export function Hero() {
  const t = useT();
  const section = useRef<HTMLElement>(null);
  const textBlock = useRef<HTMLDivElement>(null);
  // free part of the hero for the set (fractions): right of the text on wide layouts, above it on stacked ones
  const frame = useRef<HeroFrame>({ x0: 0.5, x1: 0.97, y0: 0.1, y1: 0.92 });
  const [frameStyle, setFrameStyle] = useState<React.CSSProperties | undefined>(undefined);
  const [frameKey, setFrameKey] = useState(0);
  useEffect(() => {
    const measure = () => {
      const sec = section.current?.getBoundingClientRect();
      const txt = textBlock.current?.getBoundingClientRect();
      if (!sec || !txt || !sec.width || !sec.height) return;
      // phones, and tablets held upright: set on top, text below (same rule as the CSS layout)
      const stacked = sec.width < 768 || (sec.height > sec.width && sec.width < 1280);
      const header = 76;
      let f: HeroFrame;
      if (stacked) {
        // phones and narrow tablets: between the header and the eyebrow line above the headline
        const bottom = Math.max(sec.height * 0.42, txt.top - sec.top - 8);
        f = { x0: 0.03, x1: 0.97, y0: header / sec.height, y1: bottom / sec.height };
      } else {
        // the text's real right edge (it differs per breakpoint and font), with a small gutter
        const left = Math.min(sec.width * 0.6, txt.right - sec.left + 24);
        f = { x0: left / sec.width, x1: 0.975, y0: (header + 8) / sec.height, y1: 0.93 };
      }
      frame.current = f;
      setFrameKey((k) => k + 1);
      setFrameStyle({
        left: `${f.x0 * 100}%`,
        width: `${(f.x1 - f.x0) * 100}%`,
        top: `${f.y0 * 100}%`,
        height: `${(f.y1 - f.y0) * 100}%`,
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (section.current) ro.observe(section.current);
    if (textBlock.current) ro.observe(textBlock.current);
    document.fonts?.ready.then(measure).catch(() => {});
    return () => ro.disconnect();
  }, []);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [ready, setReady] = useState(false); // 3D canvas is up → fade the lightweight still out
  const [mount3d, setMount3d] = useState(false); // progressive: content first, 3D after the first paint
  const [active, setActive] = useState(true);
  const [abandoned, setAbandoned] = useState(false);
  const sceneMounted = useRef(false);
  const onFallback = useCallback((on: boolean) => on && setReady(false), []);

  useEffect(() => {
    const ok = hasWebGL();
    setWebgl(ok);
    // start the 3D scene once the browser is idle after first paint, so text and buttons are usable immediately
    const go = () => setMount3d(true);
    const weak = getQuality() === 'low';
    // the scene is built only after the visitor has been still for a moment (longer on phones and weak devices),
    // so a quick first tap or scroll never competes with it; a tap on a link cancels it entirely
    const touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    let cancelIdle = () => {};
    const idle = !ok ? 0 : window.setTimeout(() => (cancelIdle = whenUserIdle(go, weak ? 5000 : touch ? 4000 : 300)), 100);
    const io = new IntersectionObserver(([e]) => setActive(e.isIntersecting), { threshold: 0.02 });
    if (section.current) io.observe(section.current);
    return () => {
      clearTimeout(idle as number);
      cancelIdle();
      io.disconnect();
    };
  }, []);

  // the visitor is leaving for another page: a scene that is not on screen yet is abandoned at once, so building it
  // (a long main-thread task plus shader compilation on the GPU) never competes with the page they asked for
  const readyRef = useRef(false);
  readyRef.current = ready;
  useEffect(() => {
    const leave = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      // once the scene component exists it stops itself (removing a canvas mid-setup crashes)
      if (!a || readyRef.current || sceneMounted.current || a.target === '_blank') return;
      if (a.origin !== location.origin || a.pathname === location.pathname) return;
      setAbandoned(true);
    };
    document.addEventListener('pointerdown', leave, true);
    document.addEventListener('click', leave, true);
    return () => {
      document.removeEventListener('pointerdown', leave, true);
      document.removeEventListener('click', leave, true);
    };
  }, []);

  return (
    <section ref={section} className="relative h-[100svh] min-h-[640px] w-full overflow-hidden bg-[#0b0909]">
      {/* static light: one warm pool behind the set, a low red glow from the brand colour (no blur filters, no animation) */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_55%_at_50%_34%,rgba(255,214,170,.14),transparent_62%),radial-gradient(ellipse_90%_60%_at_50%_105%,rgba(144,0,0,.45),transparent_70%)] md:bg-[radial-gradient(ellipse_48%_60%_at_66%_40%,rgba(255,214,170,.16),transparent_62%),radial-gradient(ellipse_80%_60%_at_70%_110%,rgba(144,0,0,.45),transparent_70%)]" />

      <div className="absolute inset-0">
        {/* lightweight still: visible instantly, fades out when the 3D scene is ready */}
        <div className={`absolute inset-0 transition-opacity duration-700 ${webgl && ready ? 'opacity-0' : 'opacity-100'}`} aria-hidden>
          <FallbackHero frame={frameStyle} />
        </div>
        {/* created only if the hero is on screen at that moment; kept (paused) once created */}
        {webgl === true && mount3d && !abandoned && (active || ready) && (
          // on a WebGL error or lost GPU context the still image above comes back instead of an empty frame
          <ThreeGuard fallback={null} onFallback={onFallback}>
            <HeroScene active={active} frame={frame} frameKey={frameKey} onReady={() => setReady(true)} onMount={() => (sceneMounted.current = true)} />
          </ThreeGuard>
        )}
      </div>

      {/* legibility: text sits on the dark side of the frame */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-ink via-ink/75 to-transparent md:h-[45%] md:portrait:max-xl:h-[55%]" />
      <div className="pointer-events-none absolute inset-y-0 left-0 hidden w-[55%] bg-gradient-to-r from-[#0b0909] via-[#0b0909]/70 to-transparent md:block md:portrait:max-xl:hidden" />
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

      <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-28 md:inset-y-0 md:flex md:items-center md:pb-0 md:portrait:max-xl:items-end md:portrait:max-xl:pb-24">
        <div className="container-x">
          <div ref={textBlock} className="max-w-xl md:max-w-[44rem]">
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
              <Link href="/menu" className="btn-primary min-h-[52px] !px-8 text-base">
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
      <div className="pointer-events-none absolute bottom-24 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-ivory-400 md:bottom-8 md:flex md:portrait:max-xl:hidden">
        <span>Kəşf et</span>
        <span className="h-10 w-px bg-gradient-to-b from-kin to-transparent" />
      </div>
    </section>
  );
}
