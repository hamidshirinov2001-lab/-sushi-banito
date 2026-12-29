import { privateMeta } from '@/lib/seo';
import { Suspense } from 'react';
import { Track } from '@/components/sections/Track';

export const metadata = privateMeta('Sifariş izləmə');

export default function TrackPage() {
  return (
    <Suspense>
      <Track />
    </Suspense>
  );
}
