'use client';
import { useState } from 'react';
import type { Product, VisualKind } from '@/lib/types';
import { SushiSvg } from '@/components/three/SushiSvg';
import { cx } from '@/lib/format';

const STATIC: VisualKind[] = [
  'philadelphia', 'california', 'cheese', 'maki', 'hot-crab', 'hot-chicken', 'hot-salmon', 'dragon', 'tempura-shrimp', 'burger',
  'drink', 'soy', 'wasabi', 'ginger', 'sauce', 'noodles', 'nigiri', 'edamame', 'snack',
];

/** Pre-rendered (build-time) WebP of the 3D model: no WebGL work on the visitor's device. */
export function thumbUrl(product: Pick<Product, 'id' | 'visual'>) {
  if (product.visual === 'set') {
    const h = [...product.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return `/thumbs/set-v${h % 6}.webp`;
  }
  return STATIC.includes(product.visual) ? `/thumbs/${product.visual}.webp` : null;
}

/**
 * Uses the uploaded product photo when available (admin → Məhsullar → Şəkil yüklə),
 * otherwise the pre-rendered 3D image of its model, otherwise a vector illustration.
 */
export function ProductImage({ product, className, priority = false }: { product: Product; className?: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = product.imageUrl || thumbUrl(product);
  if (!src || failed) return <SushiSvg kind={product.visual} className={cx('h-full w-full p-6', className)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={product.name}
      width={600}
      height={600}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      // @ts-expect-error fetchpriority is a valid HTML attribute
      fetchpriority={priority ? 'high' : 'auto'}
      onError={() => setFailed(true)}
      className={cx('h-full w-full object-contain', product.imageUrl && 'object-cover', className)}
    />
  );
}
