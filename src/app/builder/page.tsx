import { pageMeta } from '@/lib/seo';
import { Builder } from '@/components/builder/Builder';

export const metadata = pageMeta({
  title: 'Öz sushi qutunu qur — 3D',
  description: 'Sushi Banito 3D qutu: rolları seç, qutunu doldur və sifariş et. Bakıda sushi çatdırılması.',
  path: '/builder/',
});

export default function BuilderPage() {
  return <Builder />;
}
