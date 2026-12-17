import { Hero } from '@/components/sections/Hero';
import {
  Marquee, SignatureSets, BuilderTeaser, Bestsellers, CategoryTiles, RecentlyViewed, Promotions, DeliverySection, BranchesSection, FinalCta,
} from '@/components/sections/HomeSections';

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <SignatureSets />
      <BuilderTeaser />
      <Bestsellers />
      <Promotions />
      <CategoryTiles />
      <RecentlyViewed />
      <DeliverySection />
      <BranchesSection />
      <FinalCta />
    </>
  );
}
