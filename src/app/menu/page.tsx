import { pageMeta } from '@/lib/seo';
import { MenuView } from '@/components/sections/MenuView';

export const metadata = pageMeta({
  title: 'Menyu — Sushi sifarişi Bakı',
  description: 'Sushi Banito menyusu: sushi setləri, Philadelphia, California, isti rollar, maki, tempura və sushi burgerlər. Bakıda sushi çatdırılması.',
  path: '/menu/',
});

export default function MenuPage() {
  return (
    <MenuView />
  );
}
