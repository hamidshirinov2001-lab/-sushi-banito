'use client';
import { useState } from 'react';
import type { Product } from '@/lib/types';
import { plateTone, type PlateTone } from '@/lib/menu';
import { cx } from '@/lib/format';
import { hasPhoto, ProductImage } from './ProductImage';

const RIM: Record<PlateTone, string> = { red: 'var(--rim-red)', green: 'var(--rim-green)', orange: 'var(--rim-orange)', neutral: 'var(--rim-neutral)' };

/**
 * A product served on a plate; the rim colour marks the kind of dish (sets red, rolls green, hot rolls orange, rest neutral).
 * Two shapes with the same footprint and rim: cut-out illustrations sit on a round plate, real photos on a square one,
 * because a circle would cut off the food at the corners of a rectangular photo. The image is always shown whole, in its
 * own proportions. The slot is square from the start, so nothing moves when the image arrives.
 * The frame itself is decoration: assistive technology gets the image's alt text only.
 */
export function Plate({ product, priority, sizes, className, large }: { product: Product; priority?: boolean; sizes?: string; className?: string; large?: boolean }) {
  const [lost, setLost] = useState(false);
  const photo = hasPhoto(product) && !lost;
  return (
    <span
      className={cx('relative block aspect-square overflow-hidden bg-[var(--plate)]', large ? 'border-[8px]' : 'border-[5px]', photo ? 'rounded-[18%]' : 'rounded-full', className)}
      style={{ borderColor: RIM[plateTone(product)], boxShadow: 'var(--plate-shadow)' }}
    >
      <ProductImage product={product} priority={priority} sizes={sizes} contain onFallback={() => setLost(true)} className={cx('absolute inset-0', !photo && (product.visual === 'set' ? 'scale-[.84]' : 'scale-[.94]'))} />
    </span>
  );
}
