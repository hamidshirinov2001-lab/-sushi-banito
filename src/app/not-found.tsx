import Link from 'next/link';
import { privateMeta } from '@/lib/seo';

export const metadata = privateMeta('Səhifə tapılmadı');

export default function NotFound() {
  return (
    <div className="container-x grid min-h-[80vh] place-items-center pt-28 text-center">
      <div>
        <p aria-hidden className="font-jp text-8xl text-ivory/10">迷子</p>
        <h1 className="h-display mt-4 text-5xl">Səhifə tapılmadı</h1>
        <p className="mx-auto mt-4 max-w-sm text-ivory-200">Bu ünvanda səhifə yoxdur və ya köçürülüb.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/menu" className="btn-primary min-h-[48px]">Menyu</Link>
          <Link href="/" className="btn-ghost min-h-[48px]">Ana səhifə</Link>
        </div>
      </div>
    </div>
  );
}
