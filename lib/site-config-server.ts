import 'server-only';
import { revalidatePath, revalidateTag, unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import {
  AnnouncementSchema,
  BrandingSchema,
  DEFAULT_ANNOUNCEMENT,
  DEFAULT_BRANDING,
  DEFAULT_CONFIG,
  DEFAULT_DESIGN,
  DEFAULT_FOOTER,
  DEFAULT_HEADER,
  DEFAULT_HOME,
  DesignSchema,
  FooterSchema,
  HeaderSchema,
  HomeSchema,
  PlansSchema,
  DEFAULT_PLANS,
  SystemSchema,
  DEFAULT_SYSTEM,
  AdsSchema,
  DEFAULT_ADS,
  mergeSection,
  type SiteConfig,
} from '@/lib/site-config';

export const SITE_CONFIG_TAG = 'site-config';

/** Settings sections edited in the admin, each stored as one JSON row */
export const SECTIONS = ['branding', 'design', 'header', 'announcement', 'footer', 'home', 'plans', 'system', 'ads'] as const;
export type SiteSection = (typeof SECTIONS)[number];

/** The stored settings rows, as saved. Only these are cached, so changes to the defaults in code apply at once. */
async function readRows(): Promise<Record<string, unknown>> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [...SECTIONS, 'siteName', 'tagline', 'contactEmail'] } } });
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

/** Stored settings merged over the defaults, dropping anything that no longer validates */
function buildConfig(stored: Record<string, unknown>): SiteConfig {
  const get = (key: string) => stored[key];
  // The first Settings page stored these as separate strings; they still apply until Branding is saved
  const legacy = Object.fromEntries((['siteName', 'tagline', 'contactEmail'] as const).flatMap((k) => (typeof get(k) === 'string' && get(k) ? [[k, get(k)]] : [])));
  return {
    branding: mergeSection(BrandingSchema, DEFAULT_BRANDING, { ...legacy, ...((get('branding') as object) ?? {}) }),
    design: mergeSection(DesignSchema, DEFAULT_DESIGN, get('design')),
    header: mergeSection(HeaderSchema, DEFAULT_HEADER, get('header')),
    announcement: mergeSection(AnnouncementSchema, DEFAULT_ANNOUNCEMENT, get('announcement')),
    footer: mergeSection(FooterSchema, DEFAULT_FOOTER, get('footer')),
    home: mergeSection(HomeSchema, DEFAULT_HOME, get('home')),
    plans: mergeSection(PlansSchema, DEFAULT_PLANS, get('plans')),
    system: mergeSection(SystemSchema, DEFAULT_SYSTEM, get('system')),
    ads: mergeSection(AdsSchema, DEFAULT_ADS, get('ads')),
  };
}

/**
 * The stored settings, cached across requests and pages. Saving in the admin clears the cache at once;
 * the hourly refresh only matters for changes made straight in the database.
 */
const cachedRows = unstable_cache(readRows, ['site-settings-rows'], { tags: [SITE_CONFIG_TAG], revalidate: 3600 });

export async function getSiteConfig(): Promise<SiteConfig> {
  try {
    return buildConfig(await cachedRows());
  } catch (err) {
    // No database (for example while building without one): render with the defaults, without caching them
    console.error('Site settings unavailable, using defaults:', err instanceof Error ? err.message : err);
    return DEFAULT_CONFIG;
  }
}

/** Saves one settings section and refreshes every page, so the change is live straight away */
export async function saveSiteSection(key: SiteSection, value: object) {
  await prisma.siteSetting.upsert({ where: { key }, update: { value, type: 'JSON' }, create: { key, value, type: 'JSON' } });
  publishSiteChange();
}

/** Clears the cached settings and every pre-built page */
export function publishSiteChange() {
  revalidateTag(SITE_CONFIG_TAG);
  revalidatePath('/', 'layout');
}
