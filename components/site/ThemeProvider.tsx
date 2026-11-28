'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { ThemeProvider as NextThemesProvider } from 'next-themes';

/**
 * Light/dark theme: starts with the Design system default (dark unless changed in the admin) until the visitor picks one in the header.
 * Embedded calculators (/embed/...?theme=dark) show the theme the host site asked for,
 * without changing the visitor's own saved choice for this site.
 */
export function ThemeProvider({ children, defaultTheme = 'dark' }: { children: React.ReactNode; defaultTheme?: 'system' | 'light' | 'dark' }) {
  const pathname = usePathname();
  const [forced, setForced] = useState<string | undefined>();
  useEffect(() => {
    const theme = pathname?.startsWith('/embed/') ? new URLSearchParams(window.location.search).get('theme') : null;
    setForced(theme === 'light' || theme === 'dark' ? theme : undefined);
  }, [pathname]);

  return (
    <NextThemesProvider attribute="class" defaultTheme={defaultTheme} enableSystem disableTransitionOnChange forcedTheme={forced}>
      {children}
    </NextThemesProvider>
  );
}
