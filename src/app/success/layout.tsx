import { privateMeta } from '@/lib/seo';

export const metadata = privateMeta('Sifariş qəbul olundu');

export default function SuccessLayout({ children }: { children: React.ReactNode }) {
  return children;
}
