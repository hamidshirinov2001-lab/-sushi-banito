import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/format';

export const dynamic = 'force-static';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/checkout', '/success', '/favorites', '/track'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
