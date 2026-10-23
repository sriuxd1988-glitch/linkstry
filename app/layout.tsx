import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { SITE_URL } from '@/lib/site';
import { ThemeProvider } from '@/components/site/ThemeProvider';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'AllTools - Free Online Utilities & Developer Tools',
    template: '%s | AllTools',
  },
  description: '100+ free online tools for developers, designers, and everyday users.',
  keywords: ['online tools', 'developer tools', 'utilities', 'base64', 'JSON', 'image tools'],
  applicationName: 'AllTools',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}