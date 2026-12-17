import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MenuView } from '@/components/sections/MenuView';

export const metadata: Metadata = { title: 'Seçilmişlər', robots: { index: false } };

export default function FavoritesPage() {
  return (
    <Suspense>
      <MenuView favoritesOnly />
    </Suspense>
  );
}
