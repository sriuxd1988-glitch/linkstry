/** Public base URL of the site, used for absolute links (sitemap, canonical and share URLs) */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || (process.env.NODE_ENV === 'production' ? 'https://linkstry.com' : 'http://localhost:7001')).replace(/\/$/, '');
