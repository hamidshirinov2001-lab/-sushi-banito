'use client';
import { useCatalog } from '@/store/catalog';
import { useUI } from '@/store/ui';
import { ProductCard } from '@/components/ui/ProductCard';
import { Chapter } from './Home';

/** Shown only to returning visitors: products they looked at recently on this device. */
export function RecentlyViewed() {
  const recent = useUI((s) => s.recent);
  const byId = useCatalog((s) => s.byId);
  const items = recent.map((id) => byId[id]).filter(Boolean).slice(0, 4);
  if (!items.length) return null;
  return (
    <section className="container-x pt-24">
      <Chapter n={5} label="Sizin üçün" title="Son baxdıqlarınız" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} />
        ))}
      </div>
    </section>
  );
}
