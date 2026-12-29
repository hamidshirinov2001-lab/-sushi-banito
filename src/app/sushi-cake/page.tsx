import type { Metadata } from 'next';
import { CakeBuilder } from '@/components/cake/CakeBuilder';

// kept out of search engines while the owner has the cake orders switched off; remove `robots` when they open
export const metadata: Metadata = {
  robots: { index: false, follow: true },
  title: 'Öz sushi tortunu özün hazırla',
  description: 'Ad günü və xüsusi günlər üçün sushi tort: rolları seç, düzülüşü 3D görünüşdə yığ və sifariş et. Sushi Banito, Bakı.',
  alternates: { canonical: '/sushi-cake' },
};

export default function SushiCakePage() {
  return <CakeBuilder />;
}
