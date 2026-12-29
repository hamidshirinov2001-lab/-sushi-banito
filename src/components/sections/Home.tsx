'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { useCatalog } from '@/store/catalog';
import { useCart } from '@/store/cart';
import { useUI } from '@/store/ui';
import { categories } from '@/data/categories';
import { promotions } from '@/data/site';
import { unitPrice } from '@/lib/pricing';
import { money, cx } from '@/lib/format';
import { branchStatus, closedNote, hoursLabel, useNow } from '@/lib/hours';
import type { Product } from '@/lib/types';
import { ProductCard } from '@/components/ui/ProductCard';
import { ProductImage } from '@/components/ui/ProductImage';
import { playSound } from '@/lib/sound';

/*
 * Homepage 6.0 — "Japanese food cinema".
 * Each section is a numbered chapter (一 … 八) with its own layout, alternating dark cinematic frames with a warm
 * washi-paper section, so the page has rhythm instead of eight identical card grids.
 * Motion: one shared IntersectionObserver adds a short CSS reveal; nothing animates continuously.
 */

const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八'];

/** Chapter heading used by every section: kanji numeral, gold rule, label, title. */
export function Chapter({ n, label, title, light, children }: { n: number; label: string; title: React.ReactNode; light?: boolean; children?: React.ReactNode }) {
  return (
    <div className="rv mb-10 flex flex-col justify-between gap-6 md:mb-14 md:flex-row md:items-end">
      <div>
        <p className={cx('mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em]', light ? 'text-shu' : 'text-kin')}>
          <span className="font-jp text-base tracking-normal">{KANJI[n - 1]}</span>
          <span className={cx('h-px w-10', light ? 'bg-shu/50' : 'bg-kin/50')} />
          {label}
        </p>
        <h2 className={cx('font-display text-[2.4rem] font-extrabold leading-[1.02] tracking-tight md:text-6xl', light ? 'text-ink' : 'text-ivory')}>{title}</h2>
      </div>
      {children}
    </div>
  );
}

/** One observer for every `.rv` element on the page: a 0.5 s rise when it first enters the viewport. */
export function RevealRoot() {
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('.rv:not(.rv-in)')];
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((e) => e.classList.add('rv-in'));
      return;
    }
    document.documentElement.classList.add('rv-armed');
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('rv-in');
            io.unobserve(e.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    );
    els.forEach((e) => io.observe(e));
    // anything already on screen (or above it, after a back navigation) is shown straight away
    els.forEach((e) => e.getBoundingClientRect().top < window.innerHeight && e.classList.add('rv-in'));
    return () => io.disconnect();
  });
  return null;
}

function AddButton({ p, compact }: { p: Product; compact?: boolean }) {
  const add = useCart((s) => s.addProduct);
  const notify = useUI((s) => s.notify);
  return (
    <button
      className={compact ? 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sushi text-xl text-ink transition active:scale-90' : 'btn-primary min-h-[48px]'}
      aria-label={compact ? `Səbətə at: ${p.name}` : undefined}
      title={compact ? undefined : `${p.name} səbətə əlavə et`}
      onClick={() => {
        add(p.id);
        notify(`${p.name} səbətə əlavə olundu`);
        playSound('add');
      }}
    >
      {compact ? '+' : '+ Səbətə at'}
    </button>
  );
}

/* 二 — Signature sets: one large feature, the rest as an editorial menu list. */
export function SignatureSets() {
  const products = useCatalog((s) => s.products);
  const openQuickView = useUI((s) => s.openQuickView);
  const sets = useMemo(
    () => products.filter((p) => p.category === 'sets').sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || (b.pieces > 0 ? 1 : 0) - (a.pieces > 0 ? 1 : 0) || a.sort - b.sort).slice(0, 5),
    [products],
  );
  if (!sets.length) return null;
  const [feature, ...rest] = sets;
  return (
    <section id="sets" className="container-x scroll-mt-24 pt-24 md:pt-36">
      <Chapter n={2} label="İmza setləri" title={<>Paylaşmaq üçün<br className="hidden md:block" /> yaradılıb</>}>
        <Link href="/menu?cat=sets" className="btn-ghost min-h-[48px] self-start md:self-auto">Bütün setlər →</Link>
      </Chapter>
      <div className="grid gap-6 lg:grid-cols-12">
        <article className="rv group relative overflow-hidden rounded-[2rem] border border-kin/15 bg-[radial-gradient(ellipse_at_50%_38%,#3a2418_0%,#141110_62%)] lg:col-span-7">
          <button onClick={() => openQuickView(feature.id)} className="block w-full" aria-label={`${feature.name} — ətraflı`}>
            <div className="relative mx-auto aspect-[4/3] w-full max-w-[640px] p-6 transition duration-700 ease-out group-hover:scale-[1.03] md:p-10">
              <ProductImage product={feature} priority className="h-full w-full object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,.55)]" />
            </div>
          </button>
          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-ivory/5 p-6 md:p-8">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.3em] text-kin">Seçilmiş set</p>
              <h3 className="mt-2 font-display text-2xl font-bold leading-tight md:text-3xl">{feature.name}</h3>
              <p className="mt-2 text-sm text-ivory-400">{feature.pieces > 0 ? `${feature.pieces} ədəd` : 'Ədəd sayı menyuda'}</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="font-display text-3xl font-bold text-sushi">{money(unitPrice(feature))}</span>
              <AddButton p={feature} />
            </div>
          </div>
        </article>
        <ul className="flex flex-col divide-y divide-ivory/5 rounded-[2rem] border border-ivory/5 bg-ink-800/60 lg:col-span-5">
          {rest.map((p, i) => (
            <li key={p.id} className="rv flex items-center gap-4 p-4 md:p-5" style={{ transitionDelay: `${i * 60}ms` }}>
              <button onClick={() => openQuickView(p.id)} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-ink-700 md:h-24 md:w-24" aria-label={`${p.name} — ətraflı`}>
                <ProductImage product={p} className="h-full w-full object-cover" />
              </button>
              <div className="min-w-0 flex-1">
                <button onClick={() => openQuickView(p.id)} className="line-clamp-2 text-left font-display text-[17px] font-semibold leading-snug hover:text-sushi">
                  {p.name}
                </button>
                <p className="mt-1 text-sm text-ivory-400">
                  {p.pieces > 0 && <span>{p.pieces} əd. · </span>}
                  <span className="text-ivory">{money(unitPrice(p))}</span>
                </p>
              </div>
              <AddButton p={p} compact />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* 三 — Explore the menu: a printed-menu index on washi paper, with search. */
export function MenuExplore() {
  const products = useCatalog((s) => s.products);
  const router = useRouter();
  const [q, setQ] = useState('');
  const cats = categories.filter((c) => c.inMenu && c.id !== 'extras' && products.some((p) => p.category === c.id));
  return (
    <section className="washi mt-24 py-20 text-ink md:mt-36 md:py-28">
      <div className="container-x">
        <Chapter n={3} label="Menyu" title="Nə istəyirsən bu gün?" light>
          <form
            className="flex w-full max-w-sm items-center gap-2 rounded-full border border-ink/15 bg-white/70 p-1.5 pl-5 md:w-auto"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              router.push(q.trim() ? `/menu?q=${encodeURIComponent(q.trim())}` : '/menu');
            }}
          >
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Məhsul axtar…" aria-label="Menyuda axtar" className="min-w-0 flex-1 bg-transparent text-[16px] text-ink placeholder:text-ink/40 focus:outline-none" />
            <button className="min-h-[44px] rounded-full bg-ink px-5 text-sm font-semibold text-ivory">Axtar</button>
          </form>
        </Chapter>
        <ul className="border-t border-ink/15">
          {cats.map((c, i) => {
            const items = products.filter((p) => p.category === c.id);
            const sample = items[0];
            return (
              <li key={c.id} className="rv border-b border-ink/15" style={{ transitionDelay: `${i * 50}ms` }}>
                <Link href={`/menu?cat=${c.id}`} className="group flex items-center gap-4 py-5 md:gap-8 md:py-7">
                  <span className="w-12 shrink-0 whitespace-nowrap font-jp text-base text-shu md:w-20 md:text-xl">{c.jp}</span>
                  {sample && (
                    <span className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-ink/90 md:h-20 md:w-20">
                      <ProductImage product={sample} className="h-full w-full object-cover transition duration-500 group-hover:scale-110" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 font-display text-2xl font-extrabold tracking-tight transition group-hover:translate-x-1 md:text-5xl">{c.name}</span>
                  <span className="hidden text-sm text-ink/50 sm:block">{items.length} məhsul</span>
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-ink/20 transition group-hover:border-shu group-hover:bg-shu group-hover:text-ivory">→</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* 五 — Popular products with quick ordering. */
export function Popular() {
  const products = useCatalog((s) => s.products);
  const marked = products.filter((p) => p.isBestseller && p.category !== 'sets');
  const best = (marked.length ? marked : products.filter((p) => p.category === 'rolls' && p.inBuilder)).slice(0, 4);
  return (
    <section className="container-x pt-24 md:pt-36">
      <Chapter n={5} label={marked.length ? 'Ən çox sifariş edilənlər' : 'Rollar'} title={marked.length ? 'Bestsellerlər' : 'Sevilən rollar'}>
        <Link href="/menu?cat=rolls" className="btn-ghost min-h-[48px] self-start md:self-auto">Bütün rollar →</Link>
      </Chapter>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-4">
        {best.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}

/* 六 — Offers: a full-bleed red band with the code ready to copy. */
export function Offers() {
  const [copied, setCopied] = useState(false);
  const main = promotions.find((p) => p.code) ?? promotions[0];
  const others = promotions.filter((p) => p !== main);
  if (!main) return null;
  return (
    <section className="relative mt-24 overflow-hidden bg-shu md:mt-36">
      <span aria-hidden className="pointer-events-none absolute -bottom-16 right-[-2rem] font-jp text-[16rem] leading-none text-white/[0.07] md:text-[26rem]">{main.jp}</span>
      <div className="container-x relative grid gap-10 py-16 md:grid-cols-[1.3fr_1fr] md:items-center md:py-24">
        <div className="rv">
          <p className="mb-4 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-ivory/80">
            <span className="font-jp text-base tracking-normal">六</span>
            <span className="h-px w-10 bg-ivory/50" /> Təklif
          </p>
          <h2 className="font-display text-[2.6rem] font-extrabold leading-[1.02] tracking-tight md:text-7xl">{main.title}</h2>
          <p className="mt-4 max-w-md text-lg text-ivory/85">{main.text}</p>
          {main.code && (
            <button
              className="mt-8 inline-flex min-h-[52px] items-center gap-4 rounded-full border-2 border-dashed border-ivory/60 px-6 font-mono text-lg tracking-[0.25em] transition hover:bg-white/10 active:scale-[0.98]"
              onClick={() => {
                navigator.clipboard?.writeText(main.code!).then(() => setCopied(true), () => setCopied(false));
                setTimeout(() => setCopied(false), 2200);
              }}
            >
              {main.code}
              <span className="font-sans text-xs tracking-normal text-ivory/80">{copied ? '✓ Kopyalandı' : 'Kopyala'}</span>
            </button>
          )}
        </div>
        <div className="space-y-4">
          {others.map((p) => (
            <div key={p.id} className="rv rounded-[1.75rem] bg-black/20 p-6 md:p-8">
              <p className="font-jp text-sm text-ivory/60">{p.jp}</p>
              <h3 className="mt-2 font-display text-2xl font-bold">{p.title}</h3>
              <p className="mt-2 text-ivory/80">{p.text}</p>
            </div>
          ))}
          <Link href="/menu" className="btn min-h-[52px] w-full justify-center rounded-full bg-ivory px-8 font-semibold text-shu transition hover:bg-white active:scale-[0.98] md:w-auto">
            Menyuya keç →
          </Link>
        </div>
      </div>
    </section>
  );
}

/* 七 — Delivery: one zone checker with the fee, the full price list folded, then both branches. */
export function Delivery() {
  const zones = useCatalog((s) => s.zones);
  const branches = useCatalog((s) => s.branches);
  const now = useNow();
  const zoneId = useCart((s) => s.zoneId);
  const setZone = useCart((s) => s.setZone);
  const branchId = useCart((s) => s.branchId);
  const setBranch = useCart((s) => s.setBranch);
  const groups = useMemo(() => {
    const m = new Map<number, typeof zones>();
    zones.forEach((z) => m.set(z.fee, [...(m.get(z.fee) ?? []), z]));
    return [...m.entries()].sort((a, b) => a[0] - b[0]);
  }, [zones]);
  const sel = zones.find((z) => z.id === zoneId);
  return (
    <section id="delivery" className="container-x scroll-mt-24 pt-24 md:pt-36">
      <Chapter n={7} label="Çatdırılma" title="Bakının hər yerinə" />
      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="rv rounded-[2rem] border border-kin/15 bg-[radial-gradient(ellipse_at_20%_0%,rgba(201,163,91,.12),transparent_60%),#17191b] p-6 md:p-10">
          <label className="label" htmlFor="zone-check">Ərazinizi seçin, haqqı dərhal görün</label>
          <select id="zone-check" className="input min-h-[52px]" value={zoneId} onChange={(e) => setZone(e.target.value)}>
            <option value="">Ərazi seçin</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>{z.name}</option>
            ))}
          </select>
          <div className="mt-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-ivory-400">Çatdırılma haqqı</p>
              <p className="mt-2 font-display text-6xl font-extrabold text-sushi md:text-7xl">{sel ? (sel.fee === 0 ? 'Pulsuz' : money(sel.fee)) : '—'}</p>
            </div>
            {sel && <Link href="/menu" className="btn-primary min-h-[48px]">Sifariş et →</Link>}
          </div>
          <details className="group mt-8 border-t border-ivory/10 pt-5">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between text-sm font-semibold text-ivory-200">
              Bütün ərazilər və qiymətlər <span className="transition group-open:rotate-45">+</span>
            </summary>
            <div className="mt-4 space-y-4">
              {groups.map(([fee, zs]) => (
                <div key={fee} className="flex gap-4">
                  <span className="w-20 shrink-0 text-sm font-semibold text-leaf">{fee === 0 ? 'Pulsuz' : `${fee} AZN`}</span>
                  <p className="text-sm leading-relaxed text-ivory-400">
                    {zs.map((z, i) => (
                      <button key={z.id} onClick={() => setZone(z.id)} className={cx('inline-flex min-h-[40px] items-center hover:text-ivory', z.id === zoneId && 'font-semibold text-sushi')}>
                        {z.name}
                        {i < zs.length - 1 ? ', ' : ''}
                      </button>
                    ))}
                  </p>
                </div>
              ))}
            </div>
          </details>
        </div>
        <div id="branches" className="grid scroll-mt-24 gap-4">
          {branches.map((b) => (
            <div key={b.id} className={cx('rv rounded-[2rem] border bg-ink-800/70 p-6 md:p-8', branchId === b.id ? 'border-sushi/50' : 'border-ivory/5')}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.3em] text-kin">Filial</p>
                  <h3 className="mt-1 font-display text-2xl font-bold">{b.name.replace('Sushi Banito – ', '')}</h3>
                </div>
                <span className={cx('rounded-full px-3 py-1 text-xs', branchStatus(b, now) === 'open' ? 'bg-emerald-500/15 text-emerald-300' : 'bg-shu/20 text-red-300')}>{{ open: '● Açıqdır', closed: closedNote(b), off: 'Müvəqqəti bağlı' }[branchStatus(b, now)]}</span>
              </div>
              <p className="mt-4 text-sm text-ivory-400">{b.address}</p>
              <p className="mt-1 text-sm text-ivory-400">{hoursLabel(b)} · {b.coverage}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button disabled={!b.available} onClick={() => setBranch(b.id)} className={cx('min-h-[44px]', branchId === b.id ? 'btn-primary' : 'btn-ghost')}>
                  {branchId === b.id ? '✓ Seçildi' : 'Bu filialı seç'}
                </button>
                <a href={`tel:${b.phone.replace(/\s/g, '')}`} className="btn-ghost min-h-[44px]">Zəng et</a>
                <a href={`https://wa.me/${b.whatsapp}`} target="_blank" rel="noreferrer" className="btn-ghost min-h-[44px]">WhatsApp</a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* 八 — Final call to action: a closing title card. */
export function Finale() {
  return (
    <section className="relative mt-24 overflow-hidden border-t border-kin/10 bg-[radial-gradient(ellipse_70%_80%_at_50%_100%,rgba(144,0,0,.45),transparent_70%),#0b0909] md:mt-36">
      <div className="container-x py-24 text-center md:py-36">
        <p className="rv flex items-center justify-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-kin">
          <span className="font-jp text-base tracking-normal">八</span> いただきます
        </p>
        <h2 className="rv mt-6 font-display text-[3rem] font-extrabold leading-[0.95] tracking-tight md:text-[7.5rem]">
          Acmısan?
          <br />
          <span className="text-sushi">Biz hazırıq.</span>
        </h2>
        <div className="rv mt-10 flex flex-wrap justify-center gap-3">
          <Link href="/menu" className="btn-primary min-h-[56px] !px-10 text-base">Sifariş et →</Link>
          <a href="tel:+994519759038" className="btn-ghost min-h-[56px] !px-8 text-base">+994 51 975 90 38</a>
        </div>
      </div>
    </section>
  );
}
