'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useCake } from '@/store/cake';
import { useUI } from '@/store/ui';
import { safeHref, useHome, useInstagram, type Banner } from '@/store/home';
import { promotions, siteConfig } from '@/data/site';
import { BURGERS, HOT_ROLLS, inTab, isDiscounted } from '@/lib/menu';
import { money, cx } from '@/lib/format';
import { branchStatus, closedNote, hoursLabel, openLabel, publicAddress, publicCoverage, useNow } from '@/lib/hours';
import type { Product, VisualKind } from '@/lib/types';
import { hasPhoto, ProductImage } from '@/components/ui/ProductImage';
import { PhotoPlaceholder } from '@/components/ui/PhotoPlaceholder';
import { discountOf, ProductCard } from '@/components/ui/ProductCard';
import { CakePlan } from '@/components/cake/CakePlan';
import { demoCake } from '@/components/cake/CakeTeaser';
import { HERO_PRODUCT } from './Hero';
import { BuyButton } from './BuyButton';
import { Head, PriceLine } from './parts';
import { useHydrated } from './useHydrated';

/**
 * Which products stand where, decided once for the whole page so that a photo is not repeated: the hero, a discount card,
 * a set and a roll each keep their own picture, and a category tile only takes a photo nobody else uses.
 * Only a product the restaurant marked as a bestseller may appear twice.
 */
function plan(products: Product[]) {
  const free = (p: Product) => p.id !== HERO_PRODUCT && !isDiscounted(p);
  const sets = products.filter((p) => p.category === 'sets');
  const best = sets.filter((p) => p.isBestseller);
  const list = (best.length ? best : sets.filter(free).sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)) || Number(b.pieces > 0) - Number(a.pieces > 0) || a.sort - b.sort)).slice(0, 8);
  const big = list.filter(hasPhoto).slice(0, 4);
  const found = products.filter((p) => p.category === 'rolls' && hasPhoto(p) && free(p)).sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || a.sort - b.sort).slice(0, 3);
  const rolls = found.length > 1 ? found : [];
  const used = new Set([HERO_PRODUCT, ...big.map((p) => p.id), ...rolls.map((p) => p.id), ...products.filter(isDiscounted).map((p) => p.id)]);
  return { sets: { marked: best.length > 0, total: sets.length, big, rows: list.filter((p) => !big.includes(p)) }, rolls, used };
}
const usePlan = () => {
  const products = useCatalog((s) => s.products);
  return useMemo(() => plan(products), [products]);
};

const pieces = (p: Product) => (p.pieces > 0 ? `${p.pieces} ədəd` : 'Set');

/* ------------------------------------------------------------------ campaign banners: only what the owner switched on */
function BannerCard({ b, wide }: { b: Banner; wide: boolean }) {
  const href = safeHref(b.href);
  const picture = Boolean(b.imageUrl || b.imageMeta);
  const inside = (
    <>
      {picture && (
        <span className={cx('relative block w-full overflow-hidden', wide ? 'aspect-[3/2] md:absolute md:inset-y-0 md:right-0 md:aspect-auto md:w-[58%]' : 'aspect-[3/2]')}>
          <ProductImage product={{ id: b.id, name: b.title, category: '', pieces: 0, price: 0, description: '', ingredients: [], imageUrl: b.imageUrl, imageMeta: b.imageMeta, visual: 'set', badges: [], isBestseller: false, active: true, inBuilder: false, sort: 0, isPlaceholder: false }} className="!object-cover" sizes={wide ? '(min-width: 768px) 58vw, 100vw' : '(min-width: 768px) 50vw, 100vw'} />
        </span>
      )}
      <span className={cx('relative block p-6 md:p-10', wide && picture && 'md:w-[42%] md:py-16')}>
        <span className="block text-balance font-display text-2xl font-extrabold leading-tight tracking-[-0.02em] md:text-[2.4rem]">{b.title}</span>
        {b.text && <span className="mt-3 block whitespace-pre-line text-[15px] leading-relaxed text-ivory/85 md:text-base">{b.text}</span>}
        {b.button && <span className="mt-6 inline-flex min-h-[48px] items-center rounded-full bg-[#f0e7d8] px-7 text-[15px] font-semibold text-[#17171a]">{b.button}</span>}
      </span>
    </>
  );
  const cls = 'rv sec-burgundy relative block overflow-hidden rounded-[1.75rem]';
  return href.startsWith('https:') ? <a href={href} target="_blank" rel="noreferrer" className={cls}>{inside}</a> : <Link href={href} className={cls}>{inside}</Link>;
}

export function Banners() {
  const ready = useHydrated();
  const list = useHome((s) => s.config?.banners);
  if (!ready || !list?.length) return null;
  return (
    <section aria-label="Kampaniyalar" className={cx('container-x grid gap-4 pt-12 md:pt-20', list.length > 1 && 'md:grid-cols-2')}>
      {list.map((b, i) => <div key={b.id} className={cx(list.length % 2 === 1 && i === 0 && list.length > 1 && 'md:col-span-2')}><BannerCard b={b} wide={list.length % 2 === 1 && i === 0} /></div>)}
    </section>
  );
}

/* ------------------------------------------------------------------ sets */
function BigSet({ p }: { p: Product }) {
  const open = useUI((s) => s.openQuickView);
  const off = discountOf(p);
  return (
    <article className="rv flex flex-col">
      <button type="button" onClick={() => open(p.id)} aria-label={`${p.name}, ətraflı`} className="group relative block aspect-[3/2] w-full overflow-hidden rounded-[1.5rem] bg-ink-800">
        <ProductImage product={p} sizes="(min-width: 768px) 50vw, 100vw" className="transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.03]" />
        {off > 0 && <span className="absolute left-4 top-4 rounded-full bg-shu px-3 py-1 text-sm font-bold text-white">−{off}%</span>}
      </button>
      <div className="mt-4 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h3 className="font-display text-xl font-bold leading-tight md:text-2xl">{p.name}</h3>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3"><PriceLine product={p} /><span className="text-sm text-ivory-400">{pieces(p)}</span></div>
        </div>
        <BuyButton product={p} className="max-[359px]:min-w-[120px] max-[359px]:px-4" />
      </div>
    </article>
  );
}

function SetRow({ p }: { p: Product }) {
  const open = useUI((s) => s.openQuickView);
  return (
    <li className="flex items-center gap-4 border-t border-ivory/10 py-3.5">
      <button type="button" onClick={() => open(p.id)} tabIndex={-1} aria-hidden className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-ink-800"><ProductImage product={p} sizes="64px" /></button>
      <div className="min-w-0 flex-1">
        <h3 className="text-[15px] font-semibold leading-snug md:text-base"><button type="button" onClick={() => open(p.id)} className="line-clamp-2 text-left hover:underline">{p.name}</button></h3>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-3"><PriceLine product={p} />{p.pieces > 0 && <span className="text-sm text-ivory-400">{p.pieces} ədəd</span>}</div>
      </div>
      <BuyButton product={p} compact />
    </li>
  );
}

/**
 * "Ən çox seçilən setlər" appears only when the restaurant itself has marked bestsellers (admin → Ana səhifə).
 * Until then the same place shows sets from the menu under a neutral title; popularity is never made up.
 */
export function Sets() {
  const { marked, big, rows, total } = usePlan().sets;
  const single = big.length === 1 && rows.length > 0; // one large photo with the list beside it
  if (!big.length && !rows.length) return null;
  return (
    <section id="sets" className="container-x scroll-mt-20 pt-16 md:pt-28">
      <Head title={marked ? 'Ən çox seçilən setlər' : 'Süfrə üçün setlər'} text={marked ? undefined : `Menyuda ${total} set var. Seç, birbaşa səbətə at.`} href="/menu/?cat=sets" link="Bütün setlər" />
      <div className={cx(single && 'md:grid md:grid-cols-[1.15fr_1fr] md:items-start md:gap-x-10 lg:gap-x-14')}>
        {big.length > 0 && <div className={cx('grid gap-x-6 gap-y-9', big.length > 1 && 'md:grid-cols-2')}>{big.map((p) => <BigSet key={p.id} p={p} />)}</div>}
        {rows.length > 0 && <ul className={cx('grid border-b border-ivory/10', single ? 'mt-9 md:mt-0' : 'md:grid-cols-2 md:gap-x-10', big.length > 1 && 'mt-9 md:mt-12')}>{rows.slice(0, single ? 6 : 8).map((p) => <SetRow key={p.id} p={p} />)}</ul>}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ real discounts and the real promo code, nothing else */
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avqust', 'sentyabr', 'oktyabr', 'noyabr', 'dekabr'];
/** "Bitir: 5 yanvar, 23:59" in Baku time (many browsers have no Azerbaijani month names) */
const until = (iso: string) => {
  const d = new Date(Date.parse(iso) + 4 * 3600_000);
  return `Bitir: ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}, ${d.toISOString().slice(11, 16)}`;
};

function PromoCodeLine({ alone }: { alone: boolean }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const ready = useHydrated();
  const cfg = useHome((s) => s.config);
  const own = promotions.find((p) => p.code);
  // from the database once it is known (then also its end or removal is); before that, the code the site has always shown
  const live = ready && cfg ? cfg.promo : null;
  if (ready && cfg && !live) return null;
  const code = live?.code ?? own?.code;
  if (!code) return null;
  const amount = live ? (live.type === 'percent' ? `${live.value}%` : money(live.value)) : '10%';
  const min = live ? live.min_order : 20;
  const title = `${live && !live.first_order_only ? 'Sifarişinə' : 'İlk sifarişinə'} ${amount} endirim`;
  return (
    <div className={cx('flex flex-col gap-6 md:flex-row md:items-center md:justify-between', !alone && 'mt-10 border-t border-ivory/20 pt-8')}>
      <div>
        {alone ? <h2 className="text-balance font-display text-[2rem] font-extrabold leading-[1.05] tracking-[-0.02em] md:text-[3.4rem]">{title}</h2> : <h3 className="font-display text-xl font-bold md:text-2xl">{title}</h3>}
        <p className="mt-2.5 text-[15px] text-ivory/85 md:text-base">{min > 0 && `${min} ₼-dən yuxarı sifarişdə. `}Kodu səbətdə yaz, endirim özü hesablansın.</p>
      </div>
      <button
        type="button"
        onClick={() => navigator.clipboard?.writeText(code).then(() => setCopied(true), () => setCopied(false))}
        className="inline-flex min-h-[56px] shrink-0 items-center justify-between gap-5 self-start rounded-2xl border border-dashed border-ivory/60 px-6 font-display text-xl font-bold tracking-[0.08em] transition hover:bg-white/10"
      >
        {code}
        <span aria-live="polite" className="font-sans text-sm font-medium tracking-normal text-ivory/85">{copied === null ? 'Kopyala' : copied ? 'Kopyalandı' : 'Əl ilə yazın'}</span>
      </button>
    </div>
  );
}

function OfferCard({ p }: { p: Product }) {
  const open = useUI((s) => s.openQuickView);
  return (
    <li className="rv flex flex-col overflow-hidden rounded-[1.5rem] bg-[#17171a]">
      <button type="button" onClick={() => open(p.id)} aria-label={`${p.name}, ətraflı`} className="relative block aspect-[3/2] w-full overflow-hidden bg-ink-800">
        <ProductImage product={p} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" />
        <span className="absolute left-4 top-4 rounded-full bg-[#f0e7d8] px-3.5 py-1 font-display text-lg font-extrabold text-shu">−{discountOf(p)}%</span>
      </button>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-display text-lg font-bold leading-snug">{p.name}</h3>
        <p className="mt-1 text-sm text-ivory-400">{p.pieces > 0 && `${p.pieces} ədəd`}{p.pieces > 0 && p.promoUntil && ' · '}{p.promoUntil && until(p.promoUntil)}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4"><PriceLine product={p} big /><BuyButton product={p} compact /></div>
      </div>
    </li>
  );
}

export function Offers() {
  const now = useNow(); // twice a minute: an offer whose time is over leaves the page by itself
  const products = useCatalog((s) => s.products);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const list = useMemo(() => products.filter(isDiscounted), [products, now]);
  const cfg = useHome((s) => s.config);
  const ready = useHydrated();
  if (!list.length && ready && cfg && !cfg.promo) return null;
  return (
    <section id="offers" className="sec-burgundy relative mt-16 scroll-mt-20 overflow-hidden py-14 md:mt-28 md:py-24">
      <div className="container-x relative">
        {list.length > 0 && (
          <>
            <Head title="Xüsusi təkliflər" href={list.length > 6 ? '/menu/?only=offers' : undefined} link="Bütün endirimlər" />
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">{list.slice(0, 6).map((p) => <OfferCard key={p.id} p={p} />)}</ul>
          </>
        )}
        <PromoCodeLine alone={!list.length} />
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ categories */
const CATS: { tab: string; name: string; kind: VisualKind }[] = [
  { tab: 'sets', name: 'Sushi setlər', kind: 'set' },
  { tab: 'rolls', name: 'Filadelfiya və digər rollar', kind: 'philadelphia' },
  { tab: HOT_ROLLS, name: 'İsti rollar', kind: 'hot-salmon' },
  { tab: BURGERS, name: 'Sushi burger', kind: 'burger' },
  { tab: 'snacks', name: 'Qəlyanaltılar', kind: 'snack' },
  { tab: 'drinks', name: 'Sous və içkilər', kind: 'drink' },
];

function MenuSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  return (
    <form role="search" className="mb-5 flex items-center gap-2 rounded-full border border-ivory/15 bg-ink-800 p-1.5 pl-5 focus-within:border-ivory/60 md:mb-7 md:max-w-lg" onSubmit={(e) => { e.preventDefault(); router.push(q.trim() ? `/menu/?q=${encodeURIComponent(q.trim())}` : '/menu/'); }}>
      <input value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" placeholder="Məhsul axtar" aria-label="Menyuda axtar" className="min-w-0 flex-1 bg-transparent text-base text-ivory placeholder:text-ivory-400 focus:outline-none" />
      <button className="min-h-[44px] rounded-full border border-ivory/35 px-5 text-sm font-semibold transition hover:border-ivory">Axtar</button>
    </form>
  );
}

/** A tile shows a photo of its own category only if the page has not used it yet; otherwise a neutral line drawing. */
export function Categories() {
  const products = useCatalog((s) => s.products);
  const { used } = usePlan();
  const tiles = CATS.flatMap((c) => {
    const items = products.filter((p) => inTab(p, c.tab));
    return items.length ? [{ ...c, count: items.length, photo: items.find((p) => hasPhoto(p) && !used.has(p.id)) }] : [];
  });
  if (!tiles.length) return null;
  return (
    <section className="container-x pt-16 md:pt-28">
      <Head title="Nə istəyirsən?" href="/menu/" link="Bütün menyu" />
      <MenuSearch />
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5">
        {tiles.map(({ tab, name, kind, count, photo }) => (
          <li key={tab} className="rv">
            <Link href={`/menu/?cat=${tab}`} className="group relative flex h-full flex-col overflow-hidden rounded-[1.5rem] bg-ink-800">
              <span className="tile-bg relative block aspect-[4/3] w-full overflow-hidden md:aspect-[16/9]">
                {photo ? <ProductImage product={photo} sizes="(min-width: 768px) 33vw, 50vw" className="transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.04]" /> : <PhotoPlaceholder kind={kind} className="p-2" />}
              </span>
              <span className="flex flex-1 items-start justify-between gap-2 p-4 md:p-5">
                <span className="font-display text-[15px] font-bold leading-snug md:text-xl">{name}</span>
                <span className="mt-0.5 shrink-0 text-sm tabular-nums text-ivory-400" aria-label={`${count} məhsul`}>{count}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ rolls with their own photos, on paper */
export function RollPhotos() {
  const open = useUI((s) => s.openQuickView);
  const list = usePlan().rolls;
  if (!list.length) return null;
  return (
    <section className="washi mt-16 py-14 md:mt-28 md:py-24">
      <div className="container-x">
        <Head light title="Kəsiyinə bax" text="Real foto, menyudakı qiymət." href="/menu/?cat=rolls" link="Bütün rollar" />
        <ul className={cx('grid gap-x-6 gap-y-9 sm:grid-cols-2', list.length > 2 && 'lg:grid-cols-3')}>
          {list.map((p) => (
            <li key={p.id} className="rv">
              <button type="button" onClick={() => open(p.id)} aria-label={`${p.name}, ətraflı`} className="group block aspect-square w-full overflow-hidden rounded-[1.5rem] bg-[#17171a] md:aspect-[5/4]">
                <ProductImage product={p} sizes="(min-width: 640px) 50vw, 100vw" className="transition-transform duration-500 ease-out [@media(hover:hover)]:group-hover:scale-[1.03]" />
              </button>
              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold leading-tight md:text-2xl">{p.name}</h3>
                  <div className="mt-1 flex items-baseline gap-3"><PriceLine product={p} />{p.pieces > 0 && <span className="text-sm opacity-75">{p.pieces} ədəd</span>}</div>
                </div>
                <BuyButton product={p} tone="red" className="max-[359px]:min-w-[120px] max-[359px]:px-4" />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ build your own: the box, and the cake while the owner offers it */
export function MakeYourOwn() {
  const ready = useHydrated();
  const cake = useCake((s) => Boolean(s.config?.enabled)) && ready;
  const box = 'rv group relative flex flex-col justify-between overflow-hidden rounded-[1.75rem] bg-ink-800 p-6 md:p-10';
  const cta = 'mt-6 inline-flex min-h-[48px] items-center self-start rounded-full border border-ivory/35 px-6 text-[15px] font-semibold transition group-hover:border-ivory';
  return (
    <section className="container-x pt-16 md:pt-28">
      <Head title="Özün yığ" />
      <div className={cx('grid gap-4 md:gap-6', cake && 'md:grid-cols-2')}>
        <Link href="/builder/" className={box}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hero/set-still-420.webp" srcSet="/hero/set-still-420.webp 420w, /hero/set-still-640.webp 640w" sizes="260px" width={420} height={526} alt="" loading="lazy" decoding="async" className="mx-auto h-56 w-auto md:h-72" />
          <span className="mt-6 block"><span className="block font-display text-xl font-bold md:text-2xl">Sushi qutusu</span><span className="mt-2 block text-[15px] text-ivory-400">Rolları seç, qutuya düzülməsini 3D-də gör.</span></span>
          <span className={cta}>Qutunu qur</span>
        </Link>
        {cake && (
          <Link href="/sushi-cake/" className={box}>
            <CakePlan design={demoCake.design} byId={demoCake.byId} className="mx-auto h-56 w-56 md:h-72 md:w-72" title="Sushi tort nümunəsi, yuxarıdan sxem" />
            <span className="mt-6 block"><span className="block font-display text-xl font-bold md:text-2xl">Sushi tort</span><span className="mt-2 block text-[15px] text-ivory-400">Ad günü və xüsusi günlər üçün. Ən azı 2 gün əvvəl sifariş edilir.</span></span>
            <span className={cta}>Tortu yığ</span>
          </Link>
        )}
      </div>
    </section>
  );
}

/** Only for a returning visitor, from this browser's own memory. */
export function RecentlyViewed() {
  const ready = useHydrated();
  const recent = useUI((s) => s.recent);
  const byId = useCatalog((s) => s.byId);
  const items = ready ? recent.map((id) => byId[id]).filter((p) => p?.active).slice(0, 4) : [];
  if (!items.length) return null;
  return (
    <section className="container-x pt-16 md:pt-28">
      <Head title="Son baxdıqların" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{items.map((p) => <ProductCard key={p.id} product={p} />)}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ delivery, how it works, branches, contacts */
const STEPS = [
  ['Seç', 'Set və ya rolları səbətə at.'],
  ['Ünvanı yaz', 'Ərazini və filialı seç, çatdırılma haqqını dərhal gör.'],
  ['Təsdiqlə', 'Hazır sifariş mesajını WhatsApp-da göndər.'],
  ['İzlə', 'Sifarişin mərhələsinə saytda bax.'],
];

export function Delivery() {
  const zones = useCatalog((s) => s.zones);
  const branches = useCatalog((s) => s.branches);
  const now = useNow();
  const ready = useHydrated();
  const zoneId = useCart((s) => s.zoneId);
  const setZone = useCart((s) => s.setZone);
  const branchId = useCart((s) => s.branchId);
  const setBranch = useCart((s) => s.setBranch);
  const insta = useInstagram();
  const sel = ready ? zones.find((z) => z.id === zoneId) : undefined;
  const groups = useMemo(() => {
    const m = new Map<number, typeof zones>();
    zones.forEach((z) => m.set(z.fee, [...(m.get(z.fee) ?? []), z]));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [zones]);
  const contact = 'flex min-h-[56px] items-center justify-between gap-4 border-t border-ivory/10 text-[15px] transition hover:border-ivory/40';
  return (
    <section id="delivery" className="container-x scroll-mt-20 pt-16 md:pt-28">
      <Head title="Çatdırılma və filiallar" />
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
        <div className="rv">
          <label className="block text-[15px] text-ivory-200" htmlFor="zone-check">Ərazini seç, haqqı dərhal gör</label>
          <select id="zone-check" className="input mt-2.5 min-h-[56px]" value={ready ? zoneId : ''} onChange={(e) => setZone(e.target.value)}>
            <option value="">Ərazi seçin</option>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name}</option>)}
          </select>
          <p aria-live="polite" className="mt-5 min-h-[3.4rem] font-display text-[2.6rem] font-extrabold leading-none tracking-[-0.02em] md:text-[3.4rem]">{sel ? (sel.fee === 0 ? 'Pulsuz' : money(sel.fee)) : <span className="text-ivory-400">0–{Math.max(0, ...zones.map((z) => z.fee))} ₼</span>}</p>
          <details className="group mt-5 border-y border-ivory/10">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[15px] font-semibold [&::-webkit-details-marker]:hidden">Bütün ərazilər və haqlar <span aria-hidden className="text-xl transition group-open:rotate-45">+</span></summary>
            <dl className="space-y-3 pb-5">
              {groups.map(([fee, names]) => <div key={fee} className="flex gap-4 text-sm leading-relaxed"><dt className="w-16 shrink-0 pt-2 font-semibold">{fee === 0 ? 'Pulsuz' : `${fee} ₼`}</dt><dd className="flex flex-wrap gap-x-3.5 text-ivory-400">{names.map((z) => <button key={z.id} type="button" aria-pressed={sel?.id === z.id} onClick={() => setZone(z.id)} className={cx('min-h-[40px] text-left hover:text-ivory', sel?.id === z.id && 'font-semibold text-ivory underline')}>{z.name}</button>)}</dd></div>)}
            </dl>
          </details>
          <ol className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {STEPS.map(([a, b], i) => <li key={a} className="flex gap-3.5"><span className="font-display text-xl font-extrabold leading-tight text-kin">{i + 1}</span><span className="text-[15px] leading-relaxed text-ivory-400"><strong className="block font-semibold text-ivory">{a}</strong>{b}</span></li>)}
          </ol>
        </div>
        <div id="branches" className="rv scroll-mt-24">
          <div className="grid gap-4">
            {branches.map((b) => {
              const st = branchStatus(b, now), mine = ready && branchId === b.id;
              return (
                <div key={b.id} className={cx('rounded-[1.5rem] border bg-ink-800 p-5 md:p-7', mine ? 'border-ivory/60' : 'border-ivory/10')}>
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <h3 className="font-display text-xl font-bold md:text-2xl">{b.name.replace('Sushi Banito – ', '')}</h3>
                    <span className={cx('text-sm', st === 'open' ? 'text-leaf' : 'text-red-300')}>{{ open: openLabel(b), closed: closedNote(b), off: 'Müvəqqəti bağlı' }[st]}</span>
                  </div>
                  <p className="mt-2 text-[15px] leading-relaxed text-ivory-400">{[publicAddress(b.address), publicCoverage(b.coverage), hoursLabel(b)].filter(Boolean).join('. ')}</p>
                  <button type="button" disabled={!b.available} aria-pressed={mine} onClick={() => setBranch(b.id)} className="mt-4 inline-flex min-h-[44px] items-center rounded-full border border-ivory/35 px-5 text-sm font-semibold transition hover:border-ivory disabled:opacity-50">{mine ? '✓ Bu filial seçilib' : 'Bu filialdan sifariş et'}</button>
                </div>
              );
            })}
          </div>
          <div className="mt-8 border-b border-ivory/10">
            <a href={`tel:${siteConfig.phone}`} className={contact}><span className="text-ivory-400">Zəng</span><span className="font-semibold">{siteConfig.phoneDisplay}</span></a>
            <a href={`https://wa.me/${siteConfig.phone.slice(1)}`} target="_blank" rel="noreferrer" className={contact}><span className="text-ivory-400">WhatsApp</span><span className="font-semibold">Yaz</span></a>
            {ready && insta && <a href={insta.url} target="_blank" rel="noreferrer" className={contact}><span className="text-ivory-400">Instagram</span><span className="font-semibold">{insta.name}</span></a>}
          </div>
          <Link href="/menu/" className="btn mt-8 min-h-[56px] w-full bg-shu text-base text-white hover:bg-shu-400">Menyunu aç və sifariş et</Link>
        </div>
      </div>
    </section>
  );
}
/** Reads what the owner manages for this page; small request, right after the page itself. */
export function HomeData() {
  useEffect(() => {
    const read = () => { if (document.visibilityState === 'visible') useHome.getState().load(); };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);
  return null;
}
