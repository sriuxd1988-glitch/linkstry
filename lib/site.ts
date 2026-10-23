/** Public base URL of the site, used for absolute links (sitemap, canonical and share URLs) */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
