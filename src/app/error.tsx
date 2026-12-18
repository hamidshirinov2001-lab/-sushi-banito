'use client';
import Link from 'next/link';
import { useEffect } from 'react';

/** Page-level error boundary: friendly message, no technical details shown to customers. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[page error]', error?.digest || error?.message);
  }, [error]);
  return (
    <div className="container-x grid min-h-[70vh] place-items-center pt-28 text-center">
      <div>
        <p className="font-jp text-kin">ごめんなさい</p>
        <h1 className="h-display mt-3 text-4xl md:text-6xl">Nəsə alınmadı</h1>
        <p className="mx-auto mt-4 max-w-md text-ivory-400">Səhifəni yükləyərkən xəta baş verdi. Səbətiniz qorunub saxlanılıb.</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button className="btn-primary" onClick={() => reset()}>Yenidən cəhd et</button>
          <Link href="/" className="btn-ghost">Ana səhifə</Link>
          <a href="tel:+994519759038" className="btn-ghost">Zəng et</a>
        </div>
      </div>
    </div>
  );
}
