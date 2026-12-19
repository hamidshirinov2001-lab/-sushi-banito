'use client';
import { useState } from 'react';
import type { Product, VisualKind } from '@/lib/types';
import { SushiSvg } from '@/components/three/SushiSvg';
import { srcSet } from '@/lib/productImages';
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
 * Product image, in this order of preference:
 * 1. the real Banito photo (admin → Məhsullar → Şəkil yüklə): AVIF/WebP in several widths, the browser picks the
 *    smallest that is sharp for the slot (`sizes`), with a blurred placeholder until it has loaded;
 * 2. an older single uploaded photo;
 * 3. the pre-rendered image of the product's 3D model; 4. a vector illustration.
 * The slot's size is fixed by its container (and width/height attributes), so loading never shifts the layout.
 */
export function ProductImage({
  product,
  className,
  priority = false,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 25vw',
}: {
  product: Product;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const m = product.imageMeta;

  if (m && m.v === 1 && m.widths?.length && !failed) {
    const mid = m.widths.find((w) => w >= 800) ?? m.widths[m.widths.length - 1];
    return (
      <picture className="contents">
        {m.avif && <source type="image/avif" srcSet={srcSet(m, 'avif')} sizes={sizes} />}
        <source type="image/webp" srcSet={srcSet(m, 'webp')} sizes={sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${m.base}w${mid}.webp`}
          alt={product.name}
          width={m.w}
          height={m.h}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={loaded ? undefined : { backgroundImage: `url(${m.lqip})`, backgroundSize: 'cover', backgroundPosition: 'center' }}
          className={cx('h-full w-full object-cover', className)}
        />
      </picture>
    );
  }

  const src = (!failed && product.imageUrl) || thumbUrl(product);
  if (!src) return <SushiSvg kind={product.visual} className={cx('h-full w-full p-6', className)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={product.name}
      width={600}
      height={600}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => (src === product.imageUrl ? setFailed(true) : undefined)}
      className={cx('h-full w-full object-contain', src === product.imageUrl && 'object-cover', className)}
    />
  );
}
