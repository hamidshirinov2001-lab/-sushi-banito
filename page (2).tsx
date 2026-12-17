import type { Metadata } from 'next';
import { Builder } from '@/components/builder/Builder';

export const metadata: Metadata = {
  title: 'Öz sushi qutunu qur — 3D',
  description: 'Sushi Banito interaktiv 3D builder: rolları seç, qutunu doldur və sifariş et. Bakıda sushi çatdırılması.',
  alternates: { canonical: '/builder' },
};

export default function BuilderPage() {
  return <Builder />;
}
