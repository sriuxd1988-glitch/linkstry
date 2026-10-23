'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

/** Light/dark theme: follows the device setting until the visitor picks one in the header */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
