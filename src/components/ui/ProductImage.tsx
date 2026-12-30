'use client';
import { useEffect, useRef, useState } from 'react';
import type { Product, VisualKind } from '@/lib/types';
import { SushiSvg } from '@/components/three/SushiSvg';
import { srcSet } from '@/lib/productImages';
import { photoCopy } from '@/lib/photoCopies';
import { cx } from '@/lib/format';

const STATIC: VisualKind[] = [
  'philadelphia', 'california', 'cheese', 'maki', 'hot-crab', 'hot-chicken', 'hot-salmon', 'dragon', 'tempura-shrimp', 'burger',
  'drink', 'soy', 'wasabi', 'ginger', 'sauce', 'noodles', 'nigiri', 'edamame', 'snack',
];

/**
 * Uploaded photos known to show something else. The stored record stays as it is and the illustration is shown instead;
 * uploading the right photo in the admin panel gives it a new address, so it appears by itself.
 * - Alaska roll: the file shows a large mixed set.
 */
const WRONG_PHOTOS = ['/products/mx64fbax1gcrp-1797530920228.png'];
const photoUrl = (p: Pick<Product, 'imageUrl'>) => (p.imageUrl && !WRONG_PHOTOS.some((w) => p.imageUrl!.endsWith(w)) ? p.imageUrl : null);

/** True when a real photo of the product exists; otherwise a generic illustration stands in for it. */
export const hasPhoto = (p: Pick<Product, 'imageUrl' | 'imageMeta'>) => Boolean(photoUrl(p) || p.imageMeta?.widths?.length);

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
  contain = false,
  onFallback,
  sizes = '(max-width: 640px) 92vw, (max-width: 1024px) 46vw, 25vw',
}: {
  product: Product;
  className?: string;
  priority?: boolean;
  /** show the whole photo in its own proportions instead of filling (and cropping to) the slot */
  contain?: boolean;
  /** called when the photo cannot be loaded and the illustration takes its place */
  onFallback?: () => void;
  sizes?: string;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [noThumb, setNoThumb] = useState(false);
  // An older photo has no small copies (up to 2.9 MB). Browsers may start "lazy" images thousands of pixels early on slow
  // connections, so until the card is close to the screen the illustration stands in for it.
  const photo = photoUrl(product);
  const [near, setNear] = useState(false);
  const slot = useRef<HTMLImageElement>(null);
  const m = product.imageMeta?.widths?.length ? product.imageMeta : photoCopy(photo);
  const waiting = Boolean(photo && !m && !priority && !near && !failed && thumbUrl(product));
  useEffect(() => {
    if (!waiting || !slot.current) return;
    if (!('IntersectionObserver' in window)) return setNear(true);
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px' });
    io.observe(slot.current);
    return () => io.disconnect();
  }, [waiting]);
  const alt = hasPhoto(product) && !failed ? product.name : `${product.name} (illüstrasiya)`;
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

  const src = (!failed && !waiting && photo) || thumbUrl(product);
  if (!src || noThumb) return <SushiSvg kind={product.visual} className={cx('h-full w-full p-6', className)} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={slot}
      key={src} // a new element when the photo replaces the illustration: a reused one downloads at once, even far off screen
      src={src}
      srcSet={src.startsWith('/thumbs/') ? `${src.replace('/thumbs/', '/thumbs/w320/')} 320w, ${src} 600w` : undefined}
      sizes={sizes}
      alt={alt}
      width={600}
      height={600}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onError={() => (src === photo ? lost() : waiting ? setNear(true) : setNoThumb(true))}
      className={cx('h-full w-full object-contain', src === photo && !contain && 'object-cover', className)}
    />
  );
}
