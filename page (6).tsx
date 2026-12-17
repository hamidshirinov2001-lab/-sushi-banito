import type { Metadata } from 'next';
import { Suspense } from 'react';
import { MenuView } from '@/components/sections/MenuView';

export const metadata: Metadata = {
  title: 'Menyu — Sushi sifarişi Bakı',
  description: 'Sushi Banito menyusu: sushi setləri, Philadelphia, California, isti rollar, maki, tempura və sushi burgerlər. Bakıda sushi çatdırılması.',
  alternates: { canonical: '/menu' },
};

export default function MenuPage() {
  return (
    <Suspense>
      <MenuView />
    </Suspense>
  );
}
