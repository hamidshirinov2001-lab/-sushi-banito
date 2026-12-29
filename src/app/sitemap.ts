import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/format';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/menu/`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    { url: `${SITE_URL}/builder/`, lastModified: now, changeFrequency: 'monthly', priority: 0.8 },
  ];
}
