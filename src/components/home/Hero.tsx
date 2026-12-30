'use client';
import Link from 'next/link';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { money } from '@/lib/format';
import { unitPrice } from '@/lib/pricing';
import { BuyButton } from './BuyButton';

/** The photo shown is the restaurant's own photo of this product; the caption takes name, pieces and price from the menu. */
export const HERO_PRODUCT = 'seed-extra-large-set';
const src = (f: string) => [400, 800, 1200].map((w) => `/photos/extra-large-set/w${w}.${f} ${w}w`).join(', ');

export function Hero() {
  const p = useCatalog((s) => s.byId[HERO_PRODUCT]);
  const zones = useCatalog((s) => s.zones);
  const free = zones.filter((z) => z.fee === 0).length;
  const open = useUI((s) => s.openQuickView);
  return (
    <section className="hero relative isolate flex flex-col overflow-hidden md:justify-center">
      <div className="hero-photo relative md:absolute md:inset-y-0 md:right-0 md:-z-10 md:w-[72%]">
        <picture>
          <source type="image/avif" srcSet={src('avif')} sizes="(min-width: 768px) 72vw, 100vw" />
          <source type="image/webp" srcSet={src('webp')} sizes="(min-width: 768px) 72vw, 100vw" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/photos/extra-large-set/w800.webp" width={1200} height={800} fetchPriority="high" decoding="async" alt="Extra Large Set: qara boşqabda müxtəlif rollar, vasabi, imbir və soya sousu" className="h-full w-full object-cover object-[46%_50%]" />
        </picture>
        {p?.active && (
          <div className="absolute bottom-10 right-4 z-10 flex items-center gap-3 rounded-2xl bg-[#17171a]/85 py-2 pl-4 pr-2 md:right-8 md:pl-5">
            <button type="button" onClick={() => open(p.id)} aria-label={`${p.name}, ətraflı`} className="min-h-[44px] text-left hover:underline">
              <span className="block text-[13px] font-semibold leading-snug md:text-[15px]">{p.name}</span>
              <span className="block text-[13px] text-ivory-200">{p.pieces > 0 && `${p.pieces} ədəd · `}{money(unitPrice(p))}</span>
            </button>
            <BuyButton product={p} compact />
          </div>
        )}
      </div>
      <div className="container-x pointer-events-none relative -mt-6 pb-8 md:mt-0 md:py-28">
        <div className="pointer-events-auto md:max-w-[33rem] lg:max-w-[40rem]">
          <p className="text-sm font-medium text-ivory-200 md:text-base">Sushi Banito, 2019-dan bəri Bakıda</p>
          <h1 className="mt-2.5 font-display text-[clamp(2.5rem,12.2vw,3.7rem)] font-extrabold leading-[0.98] tracking-[-0.035em] md:mt-4 md:text-[clamp(4rem,7.4vw,7rem)]">
            Süfrənə sushi gəlsin.
          </h1>
          <p className="mt-3.5 max-w-md text-[15px] leading-relaxed text-ivory-200 md:mt-6 md:text-lg">
            Setlər, rollar və isti rollar. Seç, sifariş et, ünvanına çatdıraq.
          </p>
          <div className="mt-5 flex gap-3 md:mt-9">
            <Link href="/menu/?cat=sets" className="btn min-h-[52px] flex-1 bg-shu !px-5 text-[15px] text-white hover:bg-shu-400 md:min-h-[58px] md:flex-none md:!px-9 md:text-base">İndi sifariş et</Link>
            <Link href="/menu/" className="btn min-h-[52px] flex-1 border border-ivory/35 bg-[#17171a]/50 !px-5 text-[15px] hover:border-ivory md:min-h-[58px] md:flex-none md:!px-9 md:text-base">Menyuya bax</Link>
          </div>
          <p className="mt-4 text-[13px] text-ivory-200 md:mt-6 md:text-sm">
            {zones.length} əraziyə çatdırılma{free > 0 && <>, <span className="font-semibold text-ivory">{free} ərazidə pulsuz</span></>}
          </p>
        </div>
      </div>
    </section>
  );
}
