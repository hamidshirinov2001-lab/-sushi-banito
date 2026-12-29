import { privateMeta } from '@/lib/seo';
import { Checkout } from '@/components/sections/Checkout';

export const metadata = privateMeta('Sifarişin rəsmiləşdirilməsi');

export default function CheckoutPage() {
  return <Checkout />;
}
