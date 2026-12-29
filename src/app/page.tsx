import { pageMeta } from '@/lib/seo';
import { Hero } from '@/components/sections/Hero';
import { Showcase } from '@/components/sections/Showcase';
import { CakeTeaser } from '@/components/cake/CakeTeaser';
import { RecentlyViewed } from '@/components/sections/HomeSections';
import { SignatureSets, MenuExplore, Popular, Offers, Delivery, Finale, RevealRoot } from '@/components/sections/Home';

/*
 * Homepage, in eight chapters:
 * 一 hero · 二 signature sets · 三 menu index · 四 3D sushi experience · 五 popular · 六 offers · 七 delivery · 八 final call.
 */
export const metadata = pageMeta({
  title: 'Sushi Banito — Sushi çatdırılması Bakı | Sushi sifarişi',
  description:
    'Sushi Banito — 2019-dan bəri Bakıda sushi çatdırılması. Philadelphia, California, isti rollar və sushi setləri. Öz sushi qutunu 3D-də qur və bir neçə kliklə sifariş et.',
  path: '/',
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <>
      <Hero />
      <SignatureSets />
      <MenuExplore />
      <Showcase />
      <Popular />
      <RecentlyViewed />
      <CakeTeaser />
      <Offers />
      <Delivery />
      <Finale />
      <RevealRoot />
    </>
  );
}
