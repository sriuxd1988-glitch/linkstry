'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useSiteConfig } from './SiteConfigProvider';

/** Switches between light and dark; the choice is remembered in this browser. Hidden when Design system turns it off. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { design } = useSiteConfig();
  // The theme is only known in the browser, so render a neutral button until then
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === 'dark';
  const label = mounted ? `Switch to ${dark ? 'light' : 'dark'} mode` : 'Switch colour theme';
  if (!design.themeToggle) return null;

  return (
    <button
      type="button"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground"
      aria-label={label}
      title={label}
    >
      {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}
