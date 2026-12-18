'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useCatalog } from '@/store/catalog';
import { unitPrice } from '@/lib/pricing';
import { money } from '@/lib/format';
import { hasWebGL, isMobileViewport, prefersReducedMotion } from '@/components/three/utils';
import { playSound } from '@/lib/sound';
import { ProductImage } from '@/components/ui/ProductImage';

const StoryScene = dynamic(() => import('@/components/three/StoryScene'), { ssr: false });

const CHAPTERS = [
  { k: '01', t: 'Təcrübə', h: 'Hər şey qutu açılanda başlayır', s: 'Qızılbalıq, avokado, xiyar, krem pendir, düyü və nori — hər gün təzə.' },
  { k: '02', t: 'Sushi sənəti', h: 'Rol əl ilə yığılır', s: 'Hissələr bir rola birləşir, sonra kəsilib kəsiyini göstərir.' },
  { k: '03', t: 'Xüsusi setlər', h: 'Paylaşmaq üçün setlər', s: '' },
  { k: '04', t: 'Sifariş', h: 'Təcrübəni sifariş et', s: 'Seçdiyin filial qəbzi dərhal alır, sifarişini saytdan izləyirsən.' },
];

export function ScrollStory() {
  const wrap = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [chapter, setChapter] = useState(0);
  const [active, setActive] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [mobile, setMobile] = useState(false);
  const [near, setNear] = useState(false); // mount the 3D scene only when the visitor approaches it
  const products = useCatalog((s) => s.products);
  const sets = useMemo(() => products.filter((p) => p.category === 'sets').sort((a, b) => (b.pieces > 0 ? 1 : 0) - (a.pieces > 0 ? 1 : 0) || a.sort - b.sort).slice(0, 3), [products]);

  useEffect(() => {
    setWebgl(hasWebGL());
    setMobile(isMobileViewport());
    gsap.registerPlugin(ScrollTrigger);
    // iOS/Android show and hide the address bar while scrolling; recalculating on every such resize causes jumps
    ScrollTrigger.config({ ignoreMobileResize: true });
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); io.disconnect(); } }, { rootMargin: '120% 0px' });
    io.observe(el);
    let last = 0;
    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: prefersReducedMotion() ? true : 0.6,
      onUpdate: (self) => {
        progress.current = self.progress;
        const c = Math.min(3, Math.floor(self.progress * 4.0001));
        if (c !== last) {
          last = c;
          setChapter(c);
          playSound('section');
        }
      },
      onToggle: (self) => setActive(self.isActive),
    });
    return () => {
      st.kill();
      io.disconnect();
    };
  }, []);

  return (
    <section ref={wrap} className="relative mt-24 h-[300vh] md:mt-36 md:h-[420vh]" aria-label="Sushi Banito hekayəsi">
      <div className="sticky top-0 h-[100svh] overflow-hidden bg-[radial-gradient(ellipse_at_50%_40%,#22130f_0%,#0b0909_65%)]">
        <div className="absolute inset-0">
          {webgl === true && near && <StoryScene progress={progress} active={active} mobile={mobile} />}
          {webgl === false && (
            <div className="grid h-full place-items-center">
              {sets[0] && <ProductImage product={sets[0]} className="h-[50vh] w-auto object-contain" />}
            </div>
          )}
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0b0909] to-transparent md:inset-y-0 md:left-0 md:h-auto md:w-1/2 md:bg-gradient-to-r" />

        {/* chapter rail */}
        <div className="absolute left-5 top-1/2 hidden -translate-y-1/2 flex-col gap-4 md:flex">
          {CHAPTERS.map((c, i) => (
            <div key={c.k} className={`flex items-center gap-3 text-xs transition ${i === chapter ? 'text-kin' : 'text-ivory/30'}`}>
              <span className={`h-px transition-all ${i === chapter ? 'w-8 bg-kin' : 'w-4 bg-ivory/20'}`} />
              {c.k}
            </div>
          ))}
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 pb-24 md:inset-y-0 md:flex md:items-center md:pb-0">
          <div className="container-x">
            {CHAPTERS.map((c, i) => (
              <div
                key={c.k}
                className={`max-w-md transition-all duration-700 ease-out md:pl-10 ${i === chapter ? 'opacity-100' : 'pointer-events-none absolute translate-y-6 opacity-0'}`}
                aria-hidden={i !== chapter}
              >
                <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-kin">{c.k} · {c.t}</p>
                <h2 className="h-display mt-3 text-4xl leading-[0.98] md:text-6xl">{c.h}</h2>
                {c.s && <p className="mt-4 text-ivory-200">{c.s}</p>}
                {i === 2 && (
                  <ul className="pointer-events-auto mt-5 space-y-2">
                    {sets.map((p) => (
                      <li key={p.id} className="flex items-baseline justify-between gap-4 border-b border-ivory/10 pb-2">
                        <Link href={`/menu?cat=sets`} className="hover:text-sushi">{p.name}</Link>
                        <span className="whitespace-nowrap text-sushi">
                          {money(unitPrice(p))}
                          {p.pieces > 0 && <span className="ml-2 text-xs text-ivory-400">{p.pieces} əd.</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {i === 3 && (
                  <div className="pointer-events-auto mt-6 flex flex-wrap gap-3">
                    <Link href="/menu" className="btn-primary !px-8 !py-4 text-base">Sifariş et →</Link>
                    <Link href="/builder" className="btn-ghost !px-7 !py-4 text-base">Öz qutunu qur</Link>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
