import { privateMeta } from '@/lib/seo';
import { MyOrders } from '@/components/sections/MyOrders';

export const metadata = privateMeta('Sifarişlərim');

export default function OrdersPage() {
  return <MyOrders />;
}
