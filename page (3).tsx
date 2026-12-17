import type { Metadata } from 'next';
import { Checkout } from '@/components/sections/Checkout';

export const metadata: Metadata = { title: 'Sifarişin rəsmiləşdirilməsi', robots: { index: false } };

export default function CheckoutPage() {
  return <Checkout />;
}
