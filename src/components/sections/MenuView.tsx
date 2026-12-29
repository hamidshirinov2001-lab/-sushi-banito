'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { categories, categoryById } from '@/data/categories';
import { unitPrice } from '@/lib/pricing';
import { HOT_ROLLS, inTab, isDiscounted, isHotRoll } from '@/lib/menu';
import { cx } from '@/lib/format';
import { ProductCard } from '@/components/ui/ProductCard';
import { hasPhoto } from '@/components/ui/ProductImage';
import { CategoryTabs } from '@/components/ui/CategoryTabs';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { EmptyBox } from '@/components/ui/bits';
import type { Product } from '@/lib/types';
import { ForYou } from './ForYou';
import { CakeTeaser } from '@/components/cake/CakeTeaser';

type Sort = 'default' | 'priceAsc' | 'priceDesc' | 'pieces';

const PRICES: { id: string; label: string; ok: (n: number) => boolean }[] = [
  { id: 'low', label: '10 ₼-dək', ok: (n) => n < 10 },
  { id: 'mid', label: '10–30 ₼', ok: (n) => n >= 10 && n <= 30 },
  { id: 'high', label: '30 ₼-dən çox', ok: (n) => n > 30 },
];
const TAB_LABEL: Record<string, string> = { sets: 'Setlər' };

export function MenuView({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const t = useT();
  const router = useRouter();
  const products = useCatalog((s) => s.products);
  const favorites = useUI((s) => s.favorites);
  const recent = useUI((s) => s.recent);
  const byId = useCatalog((s) => s.byId);
  // the full menu is rendered into the static HTML; the URL (?cat=, ?q=) is applied right after load by <UrlSync>
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const [onlyBest, setOnlyBest] = useState(false);
  const [onlyOffers, setOnlyOffers] = useState(false);
  const [onlyNew, setOnlyNew] = useState(false);
  const [price, setPrice] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [mounted, setMounted] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setMounted(true);
  }, []);

  const base = useMemo(() => (favoritesOnly ? products.filter((p) => favorites.includes(p.id)) : products), [products, favorites, favoritesOnly]);

  const tabs = useMemo(() => {
    const out = [{ id: 'all', label: 'Hamısı' }];
    for (const c of categories) {
      if (!c.inMenu || !base.some((p) => p.category === c.id)) continue;
      out.push({ id: c.id, label: TAB_LABEL[c.id] ?? c.name });
      if (c.id === 'rolls' && base.some(isHotRoll)) out.push({ id: HOT_ROLLS, label: 'İsti rollar' });
    }
    return out;
  }, [base]);

  // these two filters appear once the catalogue has such products
  const hasOffers = products.some(isDiscounted);
  const hasNew = products.some((p) => p.badges.includes('new'));

  const list = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('az');
    const has = (s: string) => s.toLocaleLowerCase('az').includes(needle) || s.toLowerCase().includes(q.trim().toLowerCase());
    const band = PRICES.find((b) => b.id === price);
    const l = base.filter(
      (p) =>
        inTab(p, cat) &&
        (!onlyBest || p.isBestseller) &&
        (!onlyOffers || isDiscounted(p)) &&
        (!onlyNew || p.badges.includes('new')) &&
        (!band || band.ok(unitPrice(p))) &&
        (!needle || has(p.name) || has(p.description) || p.ingredients.some(has))
    );
    if (sort === 'priceAsc') l.sort((a, b) => unitPrice(a) - unitPrice(b));
    if (sort === 'priceDesc') l.sort((a, b) => unitPrice(b) - unitPrice(a));
    if (sort === 'pieces') l.sort((a, b) => b.pieces - a.pieces);
    return l;
  }, [base, cat, q, sort, onlyBest, onlyOffers, onlyNew, price]);

  const pick = (c: string) => {
    setCat(c);
    if (!favoritesOnly) router.replace(c === 'all' ? '/menu' : `/menu?cat=${c}`, { scroll: false });
    // further down the page the new list starts at its first product, not somewhere in the middle
    const y = (top.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 118;
    if (window.scrollY > y) window.scrollTo({ top: y, behavior: 'instant' });
  };
  const reset = () => {
    setOnlyBest(false);
    setOnlyOffers(false);
    setOnlyNew(false);
    setPrice(null);
  };

  const active = Number(onlyBest) + Number(onlyOffers) + Number(onlyNew) + Number(price !== null) + Number(sort !== 'default');
  // the whole menu in its usual order is divided by category; a filtered, sorted or searched list is one grid
  const grouped = cat === 'all' && sort === 'default' && !q.trim();
  const groups: [string, Product[]][] = grouped ? [...new Set(list.map((p) => p.category))].sort((a, b) => categoryById[a].sort - categoryById[b].sort).map((c) => [c, list.filter((p) => p.category === c)]) : [['', list]];
  const recentItems = recent.map((id) => byId[id]).filter(Boolean).slice(0, 6);
  const noBest = onlyBest && !favoritesOnly && !q.trim() && !onlyOffers && !onlyNew && !price;
  let shown = 0;

  const chip = (on: boolean) => cx('chip min-h-[44px]', on && 'chip-active');
  const search = (
    <label className="relative block min-w-0 flex-1 md:w-60 md:flex-none">
      <span className="sr-only">{t.common.search}</span>
      <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ivory-400" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <input type="search" enterKeyHint="search" className="input h-11 !rounded-full !py-0 !pl-11 !pr-4" placeholder={t.common.search} value={q} onChange={(e) => setQ(e.target.value)} />
    </label>
  );

  return (
    <div className="mx-auto w-full max-w-[1320px] px-4 pt-[84px] md:px-8 md:pt-[104px]">
      <Suspense fallback={null}>
        <UrlSync onCat={setCat} onQuery={setQ} />
      </Suspense>

      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-[26px] font-extrabold leading-[44px] tracking-[-0.01em] md:text-4xl">{favoritesOnly ? 'Seçilmişlər' : 'Menyu'}</h1>
        <ThemeToggle className="grid md:hidden" />
      </div>
      <div className="mt-2 flex items-center gap-2 md:absolute md:right-[max(2rem,calc((100vw-1320px)/2+2rem))] md:top-[104px] md:mt-0">
        {search}
        <button type="button" onClick={() => setPanel((v) => !v)} aria-expanded={panel} aria-controls="menu-filters" className={cx('flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium', active ? 'border-sushi text-sushi' : 'border-ivory/15 text-ivory-200')}>
          Filtr{active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-sushi px-1 text-xs font-semibold text-ink">{active}</span>}
        </button>
      </div>

      <div className="sticky top-[67px] z-30 -mx-4 mt-1 surface-bar border-b border-ivory/10 bg-ink px-4 md:-mx-8 md:mt-3 md:px-8">
        <CategoryTabs tabs={tabs} value={cat} onChange={pick} label="Menyu bölmələri" />
      </div>

      {panel && (
        <div id="menu-filters" className="flex flex-wrap items-center gap-2 border-b border-ivory/10 py-3">
          <button type="button" aria-pressed={onlyBest} className={chip(onlyBest)} onClick={() => setOnlyBest((v) => !v)}>★ Bestseller</button>
          {hasOffers && <button type="button" aria-pressed={onlyOffers} className={chip(onlyOffers)} onClick={() => setOnlyOffers((v) => !v)}>Endirimli</button>}
          {hasNew && <button type="button" aria-pressed={onlyNew} className={chip(onlyNew)} onClick={() => setOnlyNew((v) => !v)}>Yeni</button>}
          {PRICES.map((b) => (
            <button type="button" key={b.id} aria-pressed={price === b.id} className={chip(price === b.id)} onClick={() => setPrice((v) => (v === b.id ? null : b.id))}>{b.label}</button>
          ))}
          <select className="input h-11 !w-auto !rounded-full !py-0 text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sırala">
            <option value="default">{t.sort.default}</option>
            <option value="priceAsc">{t.sort.priceAsc}</option>
            <option value="priceDesc">{t.sort.priceDesc}</option>
            <option value="pieces">{t.sort.pieces}</option>
          </select>
          {active > 0 && <button type="button" className="min-h-[44px] px-2 text-sm font-semibold text-sushi underline underline-offset-4" onClick={() => { reset(); setSort('default'); }}>Sıfırla</button>}
        </div>
      )}

      <div ref={top} />
      {list.length > 0 && (
        <p className="pt-2.5 text-[13px] text-ivory-400" role="status">
          {list.length} məhsul{list.some((p) => !hasPhoto(p)) && '. Fotosu olmayanlar illüstrasiyadır.'}
        </p>
      )}

      {mounted && list.length === 0 ? (
        noBest ? (
          <EmptyBox title="Bestseller hələ seçilməyib" sub={cat === 'all' ? 'Bütün menyuya baxıb seçim edə bilərsiniz.' : 'Bu kateqoriyada bestseller yoxdur. Kateqoriyanın bütün məhsullarına baxın.'}>
            <button type="button" className="btn-ghost mt-6 min-h-[44px]" onClick={() => setOnlyBest(false)}>{cat === 'all' ? 'Bütün menyunu göstər' : 'Hamısını göstər'}</button>
          </EmptyBox>
        ) : favoritesOnly && !base.length ? (
          <EmptyBox title="Hələ seçilmiş məhsul yoxdur" sub="Məhsul kartındakı ♡ düyməsinə basın." />
        ) : (
          <EmptyBox title="Heç nə tapılmadı" sub="Axtarışı və ya filtri dəyişin.">
            <button type="button" className="btn-ghost mt-6 min-h-[44px]" onClick={() => { reset(); setQ(''); }}>Axtarışı və filtri təmizlə</button>
          </EmptyBox>
        )
      ) : (
        groups.map(([c, items], g) => (
          <section key={c || `${cat}-${sort}`} aria-label={c ? categoryById[c].name : undefined} className={cx(!grouped && 'menu-fade')}>
            {c && <h2 className={cx('font-display text-lg font-extrabold md:text-2xl', g ? 'mt-9' : 'mt-2')}>{categoryById[c].name}</h2>}
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((p) => {
                const i = shown++;
                return (
                  <div key={p.id} className={i < 6 ? undefined : 'cv-plate'}>
                    {/* the first row is on screen at once: load those images first, the rest when they come near */}
                    <ProductCard product={p} priority={i < 4} />
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}

      {/* below the list, so a returning visitor also sees the first product straight away */}
      {!favoritesOnly && <CakeTeaser slim />}
      {!favoritesOnly && <ForYou />}

      {mounted && !favoritesOnly && recentItems.length > 0 && (
        <div className="mt-14">
          <p className="mb-4 font-display text-lg font-extrabold">Son baxdıqlarınız</p>
          <div className="no-scrollbar flex gap-3 overflow-x-auto">
            {recentItems.map((p) => (
              <button key={p.id} type="button" onClick={() => useUI.getState().openQuickView(p.id)} className="chip min-h-[44px] shrink-0">
                {p.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/** Reads ?cat= and ?q= after hydration (and on later in-page link changes) without blocking static rendering. */
function UrlSync({ onCat, onQuery }: { onCat: (c: string) => void; onQuery: (q: string) => void }) {
  const params = useSearchParams();
  useEffect(() => {
    onCat(params.get('cat') || 'all');
    const q = params.get('q');
    if (q) onQuery(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  return null;
}
