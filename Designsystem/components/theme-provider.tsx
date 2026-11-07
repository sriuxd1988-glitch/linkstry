"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ReactNode } from "react";

/** Light/dark/system theme on the `data-theme` attribute, with no flash on load. */
export function ThemeProvider({ children, defaultTheme = "system" }: { children: ReactNode; defaultTheme?: "system" | "light" | "dark" }) {
  return (
    // next-themes' own inline script is switched off (non-executing type): the layout renders themeInitScript()
    // instead, whose CSP hash is stable across builds. next-themes still provides useTheme()/setTheme().
    <NextThemesProvider attribute="data-theme" defaultTheme={defaultTheme} enableSystem disableTransitionOnChange scriptProps={{ type: "application/json", "data-replaced-by": "theme-init" }}>
      {children}
    </NextThemesProvider>
  );
}
