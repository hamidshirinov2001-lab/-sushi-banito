/**
 * Product photo pipeline (runs in the admin's browser at upload time; the site is static, so there is no server
 * to resize images on request).
 *
 *   products/<productId>/<stamp>/original.<ext>   the uploaded file, byte for byte, in the PRIVATE originals bucket
 *   products/<productId>/<stamp>/w400.webp …      resized variants, 400/800/1200/1800 px wide (never upscaled)
 *   products/<productId>/<stamp>/w400.avif …      the same in AVIF, where the admin's browser can encode it
 *
 * The product row stores `image_meta` (sizes, formats, a tiny blurred placeholder) and `image_url`
 * (the largest WebP, for older code and the management program). Files live under the product's own id,
 * so a photo can only ever belong to the product it was uploaded for.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

export interface ImageMeta {
  v: 1;
  base: string; // public URL of the folder, ending with '/'
  w: number; // original size (after EXIF rotation)
  h: number;
  widths: number[];
  avif: boolean;
  lqip: string; // ~24 px blurred WebP/JPEG data URL shown while the photo loads
  original: string; // storage path of the untouched upload
  originalBucket?: string; // the private bucket that holds it (absent: same bucket, photos uploaded by 6.1)
  originalType: string;
}

const WIDTHS = [400, 800, 1200, 1800];
export const MAX_ORIGINAL_BYTES = 20 * 1024 * 1024;

function canvasFor(bmp: ImageBitmap, width: number) {
  const k = width / bmp.width;
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(bmp, 0, 0, c.width, c.height);
  return c;
}

const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, q));

/** Encodes one size; returns null when the browser cannot produce that format (it silently falls back to PNG). */
async function encode(c: HTMLCanvasElement, type: 'image/webp' | 'image/avif', q: number) {
  const b = await toBlob(c, type, q);
  return b && b.type === type ? b : null;
}

export async function uploadProductPhoto(
  sb: SupabaseClient,
  bucket: string,
  originalsBucket: string,
  productId: string,
  file: File,
  onProgress?: (msg: string) => void,
): Promise<{ imageUrl: string; meta: ImageMeta }> {
  // the same pattern is enforced by the storage policies on the server
  if (!/^[a-z0-9_-]{1,80}$/.test(productId)) throw new Error('bad_product_id');
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const stamp = Date.now().toString(36);
  const dir = `products/${productId}/${stamp}`;
  const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' } as Record<string, string>)[file.type] ?? 'bin';
  const put = async (path: string, body: Blob, type: string, to = bucket) => {
    const { error } = await sb.storage.from(to).upload(path, body, { cacheControl: '31536000', upsert: false, contentType: type });
    if (error) throw error;
  };

  onProgress?.('Orijinal saxlanılır…');
  await put(`${dir}/original.${ext}`, file, file.type, originalsBucket);

  const widths = WIDTHS.filter((w) => w <= bmp.width);
  if (!widths.length) widths.push(bmp.width); // small photo: one variant at its own size
  let avif = true;
  const avifDone: string[] = [];
  for (const w of widths) {
    onProgress?.(`${w} px variant hazırlanır…`);
    const c = canvasFor(bmp, w);
    const webp = await encode(c, 'image/webp', 0.84);
    if (!webp) throw new Error('webp_unsupported');
    await put(`${dir}/w${w}.webp`, webp, 'image/webp');
    if (avif) {
      const a = await encode(c, 'image/avif', 0.62);
      if (a) {
        await put(`${dir}/w${w}.avif`, a, 'image/avif');
        avifDone.push(`${dir}/w${w}.avif`);
      }
      else avif = false; // this browser cannot encode AVIF: WebP only (still served to every browser)
    }
  }
  if (!avif && avifDone.length) {
    // the browser refused AVIF for a larger size after encoding smaller ones: drop those, so the set stays consistent
    await sb.storage.from(bucket).remove(avifDone);
  }

  const tiny = canvasFor(bmp, 24);
  const lqip = tiny.toDataURL('image/webp', 0.5).startsWith('data:image/webp') ? tiny.toDataURL('image/webp', 0.5) : tiny.toDataURL('image/jpeg', 0.5);
  const base = sb.storage.from(bucket).getPublicUrl(`${dir}/`).data.publicUrl.replace(/\/?$/, '/');
  const meta: ImageMeta = { v: 1, base, w: bmp.width, h: bmp.height, widths, avif, lqip, original: `${dir}/original.${ext}`, originalBucket: originalsBucket, originalType: file.type };
  bmp.close();
  return { imageUrl: `${base}w${widths[widths.length - 1]}.webp`, meta };
}

/** srcset for one format, e.g. "…/w400.webp 400w, …/w800.webp 800w". */
export const srcSet = (m: ImageMeta, fmt: 'webp' | 'avif') => m.widths.map((w) => `${m.base}w${w}.${fmt} ${w}w`).join(', ');
