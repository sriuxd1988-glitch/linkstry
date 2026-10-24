import type { MetadataRoute } from 'next';
import { mediaUrl } from '@/lib/site-config';
import { getSiteConfig } from '@/lib/site-config-server';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const { branding, design } = await getSiteConfig();
  return {
    name: `${branding.siteName} - ${branding.tagline}`,
    short_name: branding.siteName,
    description: branding.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: design.primary,
    icons: [
      branding.favicon ? { src: mediaUrl(branding.favicon), sizes: 'any' } : { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon', sizes: '180x180', type: 'image/png' },
    ],
  };
}
