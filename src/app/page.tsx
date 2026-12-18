import { Hero } from '@/components/sections/Hero';
import { ScrollStory } from '@/components/sections/ScrollStory';
import { Showcase } from '@/components/sections/Showcase';
import {
  Marquee, SignatureSets, BuilderTeaser, Bestsellers, CategoryTiles, RecentlyViewed, Promotions, DeliverySection, BranchesSection, FinalCta,
} from '@/components/sections/HomeSections';

export default function HomePage() {
  return (
    <>
      <Hero />
      <Marquee />
      <ScrollStory />
      <Showcase />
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
