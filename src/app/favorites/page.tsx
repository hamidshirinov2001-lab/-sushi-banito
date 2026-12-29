import { privateMeta } from '@/lib/seo';
import { Suspense } from 'react';
import { MenuView } from '@/components/sections/MenuView';

export const metadata = privateMeta('Seçilmişlər');

export default function FavoritesPage() {
  return (
    <Suspense>
      <MenuView favoritesOnly />
    </Suspense>
  );
}
