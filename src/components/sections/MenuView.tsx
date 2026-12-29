'use client';
import { ForYou } from './ForYou';
import { useEffect, useMemo, useState } from 'react';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { useT } from '@/i18n';
import { categories } from '@/data/categories';
import { unitPrice } from '@/lib/pricing';
import { cx } from '@/lib/format';
import { ProductCard } from '@/components/ui/ProductCard';
import { EmptyBox } from '@/components/ui/bits';
import type { CategoryId } from '@/lib/types';

type Sort = 'default' | 'priceAsc' | 'priceDesc' | 'pieces';

export function MenuView({ favoritesOnly = false }: { favoritesOnly?: boolean }) {
  const t = useT();
  const router = useRouter();
  const products = useCatalog((s) => s.products);
  const favorites = useUI((s) => s.favorites);
  const recent = useUI((s) => s.recent);
  const byId = useCatalog((s) => s.byId);
  // the full menu is rendered into the static HTML; the URL (?cat=, ?q=) is applied right after load by <UrlSync>
  const [cat, setCat] = useState<CategoryId | 'all'>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<Sort>('default');
  const [onlyBest, setOnlyBest] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  const cats = categories.filter((c) => c.inMenu && products.some((p) => p.category === c.id));

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let l = products.filter(
      (p) =>
        (favoritesOnly ? favorites.includes(p.id) : true) &&
        (cat === 'all' || p.category === cat) &&
        (!onlyBest || p.isBestseller) &&
        (!needle || p.name.toLowerCase().includes(needle) || p.description.toLowerCase().includes(needle) || p.ingredients.some((i) => i.toLowerCase().includes(needle)))
    );
    if (sort === 'priceAsc') l = [...l].sort((a, b) => unitPrice(a) - unitPrice(b));
    if (sort === 'priceDesc') l = [...l].sort((a, b) => unitPrice(b) - unitPrice(a));
    if (sort === 'pieces') l = [...l].sort((a, b) => b.pieces - a.pieces);
    return l;
  }, [products, cat, q, sort, onlyBest, favoritesOnly, favorites]);

  const pick = (c: CategoryId | 'all') => {
    setCat(c);
    if (!favoritesOnly) router.replace(c === 'all' ? '/menu' : `/menu?cat=${c}`, { scroll: false });
  };

  // no product carries the bestseller flag here: say so and offer the way out, instead of a generic "nothing found"
  const noBest = onlyBest && !favoritesOnly && !q.trim();

  const recentItems = recent.map((id) => byId[id]).filter(Boolean).slice(0, 6);

  return (
    <div className="container-x pt-28 md:pt-36">
      <Suspense fallback={null}>
        <UrlSync onCat={setCat} onQuery={setQ} />
      </Suspense>
      <div className="relative mb-10">
        <span aria-hidden className="pointer-events-none absolute -top-8 left-0 font-jp text-8xl text-ivory/[0.04]">{favoritesOnly ? '好き' : '品書き'}</span>
        <p className="eyebrow mb-3">{favoritesOnly ? t.nav.favorites : 'Sushi Banito'}</p>
        <h1 className="h-display text-5xl md:text-7xl">{favoritesOnly ? 'Seçilmişlər' : 'Menyu'}</h1>
      </div>

      {!favoritesOnly && <ForYou />}

      {/* controls */}
      <div className="sticky top-[68px] z-30 -mx-5 mb-8 border-b border-ivory/5 bg-ink/85 px-5 py-4 backdrop-blur-xl md:top-[72px] md:mx-0 md:rounded-2xl md:border md:px-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative md:w-72">
            <input className="input !rounded-full !py-2.5 pl-10" placeholder={t.common.search} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.common.search} />
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ivory-400">⌕</span>
          </div>
          <div className="no-scrollbar flex flex-1 gap-2 overflow-x-auto">
            <button className={cx('chip', cat === 'all' && 'chip-active')} onClick={() => pick('all')}>Hamısı</button>
            {cats.map((c) => (
              <button key={c.id} className={cx('chip', cat === c.id && 'chip-active')} onClick={() => pick(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button className={cx('chip', onlyBest && 'chip-active')} onClick={() => setOnlyBest((v) => !v)}>★ Bestseller</button>
            <select className="input !w-auto !rounded-full !py-2 text-sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sırala">
              <option value="default">{t.sort.default}</option>
              <option value="priceAsc">{t.sort.priceAsc}</option>
              <option value="priceDesc">{t.sort.priceDesc}</option>
              <option value="pieces">{t.sort.pieces}</option>
            </select>
          </div>
        </div>
      </div>

      {mounted && list.length === 0 ? (
        noBest ? (
          <EmptyBox title="Bestseller hələ seçilməyib" sub={cat === 'all' ? 'Bütün menyuya baxıb seçim edə bilərsiniz.' : 'Bu kateqoriyada bestseller yoxdur. Kateqoriyanın bütün məhsullarına baxın.'}>
            <button className="btn-ghost mt-6 min-h-[44px]" onClick={() => setOnlyBest(false)}>{cat === 'all' ? 'Bütün menyunu göstər' : 'Hamısını göstər'}</button>
          </EmptyBox>
        ) : (
        <EmptyBox title={favoritesOnly ? 'Hələ seçilmiş məhsul yoxdur' : 'Heç nə tapılmadı'} sub={favoritesOnly ? 'Məhsul kartındakı ♡ düyməsinə basın.' : 'Axtarışı və ya filtri dəyişin.'} />
        )
      ) : (
        // plain grid: animating the layout of ~70 cards on every filter tap blocked phones for ~0.2 s
        <div key={`${cat}-${onlyBest}-${sort}`} className="menu-fade grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6 lg:grid-cols-3 xl:grid-cols-4">
          {list.map((p, i) => (
            <div key={p.id} className={i < 4 ? undefined : 'cv-auto'}>
              {/* the first row is the LCP: load those images at once, the rest lazily */}
              <ProductCard product={p} priority={i < 4} />
            </div>
          ))}
        </div>
      )}

      {mounted && !favoritesOnly && recentItems.length > 0 && (
        <div className="mt-20">
          <p className="eyebrow mb-6">Son baxdıqlarınız</p>
          <div className="no-scrollbar flex gap-3 overflow-x-auto">
            {recentItems.map((p) => (
              <button key={p.id} onClick={() => useUI.getState().openQuickView(p.id)} className="chip shrink-0">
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
function UrlSync({ onCat, onQuery }: { onCat: (c: CategoryId | 'all') => void; onQuery: (q: string) => void }) {
  const params = useSearchParams();
  useEffect(() => {
    const c = params.get('cat') as CategoryId | null;
    onCat(c || 'all');
    const q = params.get('q');
    if (q) onQuery(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  return null;
}
