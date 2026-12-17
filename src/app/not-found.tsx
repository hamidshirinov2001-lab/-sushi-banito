import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-x grid min-h-[80vh] place-items-center pt-28 text-center">
      <div>
        <p className="font-jp text-8xl text-ivory/10">迷子</p>
        <h1 className="h-display mt-4 text-5xl">Səhifə tapılmadı</h1>
        <Link href="/" className="btn-primary mt-8">Ana səhifə</Link>
      </div>
    </div>
  );
}
