import { prisma } from '@/lib/prisma';

export const SITE_SETTING_KEYS = ['siteName', 'tagline', 'contactEmail'] as const;
export type SiteSettings = Record<(typeof SITE_SETTING_KEYS)[number], string>;

const DEFAULTS: SiteSettings = {
  siteName: 'AllTools',
  tagline: 'Free online tools and utilities',
  contactEmail: '',
};

export async function getSiteSettings(): Promise<SiteSettings> {
  const rows = await prisma.siteSetting.findMany({ where: { key: { in: [...SITE_SETTING_KEYS] } } });
  const settings = { ...DEFAULTS };
  for (const row of rows) {
    if (typeof row.value === 'string') settings[row.key as keyof SiteSettings] = row.value;
  }
  return settings;
}
