import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { getSiteConfig } from '@/lib/site-config-server';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // "Show the site in search results" off (System settings): ask every search engine to stay away
  if (!(await getSiteConfig()).system.searchVisible) return { rules: [{ userAgent: '*', disallow: '/' }] };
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
