import { Hero } from '@/components/sections/Hero';
import { Showcase } from '@/components/sections/Showcase';
import { CakeTeaser } from '@/components/cake/CakeTeaser';
import { RecentlyViewed } from '@/components/sections/HomeSections';
import { SignatureSets, MenuExplore, Popular, Offers, Delivery, Finale, RevealRoot } from '@/components/sections/Home';

/*
 * Homepage, in eight chapters:
 * 一 hero · 二 signature sets · 三 menu index · 四 3D sushi experience · 五 popular · 六 offers · 七 delivery · 八 final call.
 */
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
