import type { Metadata } from 'next';
import './globals.css';
import { SITE_URL } from '@/lib/site';
import { fontVariables, fontVar } from '@/lib/fonts';
import { designCss } from '@/lib/design-tokens';
import { mediaUrl } from '@/lib/site-config';
import { getSiteConfig } from '@/lib/site-config-server';
import { ThemeProvider } from '@/components/site/ThemeProvider';
import { SiteConfigProvider } from '@/components/site/SiteConfigProvider';

export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getSiteConfig();
  const icon = branding.favicon ? mediaUrl(branding.favicon) : '/icon.svg';
  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${branding.siteName} - ${branding.tagline}`,
      template: `%s | ${branding.siteName}`,
    },
    description: branding.description,
    keywords: ['online tools', 'developer tools', 'utilities', 'base64', 'JSON', 'image tools'],
    applicationName: branding.siteName,
    // Listing icons here replaces Next's automatic links, so the iPhone home-screen icon (app/apple-icon.tsx) is listed too
    icons: { icon, apple: '/apple-icon' },
    openGraph: { siteName: branding.siteName },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { home: _home, ...config } = await getSiteConfig();
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <head>
        {/* Design system settings from the admin panel, layered over globals.css */}
        <style id="design-tokens" dangerouslySetInnerHTML={{ __html: designCss(config.design, fontVar) }} />
      </head>
      <body>
        <SiteConfigProvider value={config}>
          <ThemeProvider defaultTheme={config.design.defaultTheme}>{children}</ThemeProvider>
        </SiteConfigProvider>
      </body>
    </html>
  );
}
