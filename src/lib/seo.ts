import type { Metadata } from 'next';

export const OG = { url: '/og.jpg', width: 1200, height: 630, type: 'image/jpeg', alt: 'Sushi Banito: Bakıda sushi çatdırılması' };

/** Title, description, canonical address and share card of one page, always about the same page. */
export function pageMeta({ title, description, path, absoluteTitle }: { title: string; description: string; path: string; absoluteTitle?: boolean }): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'az_AZ', siteName: 'Sushi Banito', url: path, title, description, images: [OG] },
    twitter: { card: 'summary_large_image', title, description, images: [OG.url] },
  };
}

/** Pages for one visitor only (cart, orders, tracking): kept out of search, without pointing at the homepage as their original. */
export const privateMeta = (title: string): Metadata => ({ title, robots: { index: false, follow: true }, alternates: { canonical: null } });
