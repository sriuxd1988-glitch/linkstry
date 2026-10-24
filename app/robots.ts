import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // The admin area, dashboard and API are not for search engines; shared pastes are private-by-link
        disallow: ['/admin', '/dashboard', '/api/', '/p/'],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
