'use client';
import { useEffect, useState } from 'react';
import type { Product } from '@/lib/types';
import { SushiSvg } from '@/components/three/SushiSvg';
import { hasWebGL } from '@/components/three/utils';
import { cx } from '@/lib/format';

/**
 * Uses the uploaded product photo when available (admin → Məhsullar → Şəkil yüklə).
 * Otherwise renders a realistic preview from the procedural 3D model.
 */
export function ProductImage({ product, className }: { product: Product; className?: string }) {
  const [src, setSrc] = useState<string | null>(product.imageUrl || null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (product.imageUrl) {
      setSrc(product.imageUrl);
      return;
    }
    let alive = true;
    if (!hasWebGL()) {
      setFailed(true);
      return;
    }
    import('@/components/three/thumbnails').then(({ getThumbnail }) =>
      getThumbnail(product.visual, product.visual === 'set' ? product.id : '').then((url) => {
        if (!alive) return;
        if (url) setSrc(url);
        else setFailed(true);
      })
    );
    return () => {
      alive = false;
    };
  }, [product.imageUrl, product.visual, product.id]);

  if (failed && !product.imageUrl) return <SushiSvg kind={product.visual} className={cx('h-full w-full p-6', className)} />;
  if (!src) return <div className={cx('shimmer h-full w-full rounded-2xl', className)} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={product.name} loading="lazy" className={cx('h-full w-full object-contain', product.imageUrl && 'object-cover', className)} />;
}
