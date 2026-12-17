import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Track } from '@/components/sections/Track';

export const metadata: Metadata = { title: 'Sifariş izləmə', robots: { index: false } };

export default function TrackPage() {
  return (
    <Suspense>
      <Track />
    </Suspense>
  );
}
