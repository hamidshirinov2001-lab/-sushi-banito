import { pageMeta } from '@/lib/seo';
import { Hero } from '@/components/home/Hero';
import { Banners, Categories, Delivery, HomeData, MakeYourOwn, Offers, RecentlyViewed, RollPhotos, Sets } from '@/components/home/Sections';
import { RevealRoot } from '@/components/home/parts';

/* Homepage: photo hero → campaigns (if any) → sets → offers → categories → rolls → build your own → delivery and branches. */
export const metadata = pageMeta({
  title: 'Sushi Banito — Sushi çatdırılması Bakı | Sushi sifarişi',
  description:
    'Sushi Banito — 2019-dan bəri Bakıda sushi çatdırılması. Philadelphia, California, isti rollar və sushi setləri. Öz sushi qutunu 3D-də qur və bir neçə kliklə sifariş et.',
  path: '/',
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <div id="home">
      <Hero />
      <Banners />
      <Sets />
      <Offers />
      <Categories />
      <RollPhotos />
      <MakeYourOwn />
      <RecentlyViewed />
      <Delivery />
      <RevealRoot />
      <HomeData />
    </div>
  );
}
