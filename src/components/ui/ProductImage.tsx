'use client';
import { useEffect, useRef, useState } from 'react';
import type { Product } from '@/lib/types';
import { PhotoPlaceholder } from './PhotoPlaceholder';
import { srcSet } from '@/lib/productImages';
import { photoCopy } from '@/lib/photoCopies';
import { cx } from '@/lib/format';

/**
 * Uploaded photos known to show something else. The stored record stays as it is and the neutral placeholder is shown instead;
 * uploading the right photo in the admin panel gives it a new address, so it appears by itself.
 * - Alaska roll: the file shows a large mixed set.
 */
const WRONG_PHOTOS = ['/products/mx64fbax1gcrp-1797530920228.png'];
const photoUrl = (p: Pick<Product, 'imageUrl'>) => (p.imageUrl && !WRONG_PHOTOS.some((w) => p.imageUrl!.endsWith(w)) ? p.imageUrl : null);

/** True when a real photo of the product exists; otherwise a neutral placeholder stands in for it. */
export const hasPhoto = (p: Pick<Product, 'imageUrl' | 'imageMeta'>) => Boolean(photoUrl(p) || p.imageMeta?.widths?.length);

/**
 * Product image, in this order of preference:
 * 1. the real Banito photo (admin → Məhsullar → Şəkil yüklə): AVIF/WebP in several widths, the browser picks the
 *    smallest that is sharp for the slot (`sizes`), with a blurred placeholder until it has loaded;
 * 2. an older single uploaded photo;
 * 3. a neutral line drawing, the same for every product of its kind.
 * The slot's size is fixed by its container (and width/height attributes), so loading never shifts the layout.
 */
export function ProductImage({
  product,
  className,
  priority = false,
  contain = false,
  onFallback,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 25vw',
}: {
  product: Product;
  className?: string;
  priority?: boolean;
  /** show the whole photo in its own proportions instead of filling (and cropping to) the slot */
  contain?: boolean;
  /** called when the photo cannot be loaded and the placeholder takes its place */
  onFallback?: () => void;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // An older photo has no small copies (up to 2.9 MB). Browsers may start "lazy" images thousands of pixels early on slow
  // connections, so until the card is close to the screen the placeholder stands in for it.
  const photo = photoUrl(product);
  const [near, setNear] = useState(false);
  const slot = useRef<HTMLSpanElement>(null);
  const m = product.imageMeta?.widths?.length ? product.imageMeta : photoCopy(photo);
  const waiting = Boolean(photo && !m && !priority && !near && !failed);
  useEffect(() => {
    if (!waiting || !slot.current) return;
    if (!('IntersectionObserver' in window)) return setNear(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px' });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [waiting]);
  const alt = product.name;
  const lost = () => {
    setFailed(true);
    onFallback?.();
  };

  if (m && m.v === 1 && m.widths?.length && !failed) {
    const mid = m.widths.find((w) => w >= 800) ?? m.widths[m.widths.length - 1];
    return (
      <picture className="contents">
        {m.avif && <source type="image/avif" srcSet={srcSet(m, 'avif')} sizes={sizes} />}
        <source type="image/webp" srcSet={srcSet(m, 'webp')} sizes={sizes} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`${m.base}w${mid}.webp`}
          alt={alt}
          width={m.w}
          height={m.h}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          onError={lost}
          style={loaded ? undefined : { backgroundImage: `url(${m.lqip})`, backgroundSize: contain ? 'contain' : 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' }}
          className={cx('h-full w-full', contain ? 'object-contain' : 'object-cover', className)}
        />
      </picture>
    );
  }

  if (!photo || failed || waiting) return <PhotoPlaceholder ref={slot} kind={product.visual} label={waiting ? product.name : `${product.name}: foto yoxdur`} className={className} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={photo}
      alt={alt}
      width={600}
      height={600}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={lost}
      className={cx('h-full w-full', contain ? 'object-contain' : 'object-cover', className)}
    />
  );
}
