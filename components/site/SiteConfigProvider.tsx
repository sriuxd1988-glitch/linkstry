'use client';

import { createContext, useContext } from 'react';
import Link from 'next/link';
import { DEFAULT_CONFIG, type PublicSiteConfig } from '@/lib/site-config';
import { BrandLogo } from './BrandLogo';

/**
 * Hands the site settings (all but the homepage's) to components anywhere in the tree, including client-only ones
 * such as the error page. The root layout reads them on the server and provides them here.
 */
const SiteConfigContext = createContext<PublicSiteConfig>(DEFAULT_CONFIG);

export function SiteConfigProvider({ value, children }: { value: PublicSiteConfig; children: React.ReactNode }) {
  return <SiteConfigContext.Provider value={value}>{children}</SiteConfigContext.Provider>;
}

export const useSiteConfig = () => useContext(SiteConfigContext);

/** The logo linking home, as configured in Branding */
export function SiteLogoLink({ size = 'md', className }: { size?: 'sm' | 'md'; className?: string }) {
  const { branding } = useSiteConfig();
  return (
    <Link href="/" className={className} aria-label={`${branding.siteName} home`}>
      <BrandLogo branding={branding} size={size} />
    </Link>
  );
}

/** Plain text from the Branding settings, for use inside server components */
export function BrandText({ field }: { field: 'siteName' | 'description' | 'tagline' }) {
  return <>{useSiteConfig().branding[field]}</>;
}
