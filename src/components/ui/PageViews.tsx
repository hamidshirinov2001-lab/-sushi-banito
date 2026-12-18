'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { track } from '@/lib/analytics';

export function PageViews() {
  const pathname = usePathname();
  useEffect(() => {
    if (pathname && !pathname.startsWith('/admin')) track('page_view');
  }, [pathname]);
  return null;
}
