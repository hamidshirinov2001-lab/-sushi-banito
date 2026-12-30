'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useCake } from '@/store/cake';
import { useInstagram } from '@/store/home';
import { useCatalog } from '@/store/catalog';
import { hoursLabel } from '@/lib/hours';
import { PrivacyToggle } from './PrivacyToggle';
import { SoundToggle } from './SoundToggle';

export function Footer() {
  const pathname = usePathname();
  const branches = useCatalog((s) => s.branches);
  const cakes = useCake((s) => Boolean(s.config?.enabled));
  const insta = useInstagram();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (pathname?.startsWith('/admin')) return null;
  return (
    <footer data-theme="dark" className="site-footer relative mt-24 pb-28 text-ivory pt-16 md:pb-14">
      <div className="container-x grid gap-12 md:grid-cols-4">
        <div className="md:col-span-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/logo-trim-290.webp" width={274} height={290} loading="lazy" decoding="async" alt="Sushi Banito — Sushi Delivery since 2019" className="h-36 w-auto" />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-ivory-400">
            Bakıda premium sushi çatdırılması. Təzə məhsullar, ustalıqla hazırlanmış rollar və qapınıza qədər sürətli çatdırılma.
          </p>
          <p className="mt-6 text-xs font-semibold uppercase tracking-[0.3em] text-sushi">2019-dan bəri · Since 2019</p>
        </div>
        <div>
          <p className="eyebrow mb-4">Filiallar</p>
          <ul className="space-y-3 text-sm text-ivory-200">
            {branches.map((b) => (
              <li key={b.id}>
                {b.name.replace('Sushi Banito – ', '')}
                <span className="block text-xs text-ivory-400">{hoursLabel(b)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="eyebrow mb-4">Əlaqə</p>
          <ul className="text-sm text-ivory-200">
            <li><a href="tel:+994519759038" className="inline-flex min-h-[44px] items-center hover:text-sushi">+994 51 975 90 38</a></li>
            <li><a href="https://wa.me/994519759038" target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center hover:text-sushi">WhatsApp</a></li>
            {mounted && insta && <li><a href={insta.url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center hover:text-sushi">Instagram {insta.name}</a></li>}
            <li><Link href="/menu" className="inline-flex min-h-[44px] items-center hover:text-sushi">Menyu</Link></li>
            <li><Link href="/builder" className="inline-flex min-h-[44px] items-center hover:text-sushi">Öz qutunu qur</Link></li>
            {mounted && cakes && <li><Link href="/sushi-cake" className="inline-flex min-h-[44px] items-center hover:text-sushi">Sushi tort sifarişi</Link></li>}
            <li><Link href="/track" className="inline-flex min-h-[44px] items-center hover:text-sushi">Sifarişimi izlə</Link></li>
            <li><Link href="/orders" className="inline-flex min-h-[44px] items-center hover:text-sushi">Sifarişlərim</Link></li>
          </ul>
        </div>
      </div>
      <div className="container-x mt-14 flex flex-col justify-between gap-3 text-xs text-ivory-200/80 md:flex-row md:items-center">
        <span>© {new Date().getFullYear()} Sushi Banito. Bütün hüquqlar qorunur.</span>
        <span className="flex items-center gap-4"><PrivacyToggle /><SoundToggle /></span>
        <span>Sushi çatdırılması Bakı · Sushi sifarişi · Sushi Baku</span>
      </div>
    </footer>
  );
}
