import type { Metadata } from 'next';
import { MyOrders } from '@/components/sections/MyOrders';

export const metadata: Metadata = { title: 'Sifarişlərim', robots: { index: false } };

export default function OrdersPage() {
  return <MyOrders />;
}
