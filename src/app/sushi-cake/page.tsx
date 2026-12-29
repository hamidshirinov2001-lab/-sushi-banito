import type { Metadata } from 'next';
import { CakeBuilder } from '@/components/cake/CakeBuilder';

export const metadata: Metadata = {
  title: 'Öz sushi tortunu özün hazırla',
  description: 'Ad günü və xüsusi günlər üçün sushi tort: rolları seç, düzülüşü 3D görünüşdə yığ və sifariş et. Sushi Banito, Bakı.',
  alternates: { canonical: '/sushi-cake' },
};

export default function SushiCakePage() {
  return <CakeBuilder />;
}
