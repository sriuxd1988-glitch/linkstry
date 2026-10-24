'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { GlobalSearch } from './GlobalSearch';
import { useSiteConfig } from './SiteConfigProvider';

/**
 * The header's search: a small box on wide screens, and a button that opens a full-width search panel on
 * phones and tablets. Ctrl/⌘+K opens it, unless the page has its own main search box (the homepage).
 */
export function HeaderSearch() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { siteName } = useSiteConfig().branding;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'k' || !(e.metaKey || e.ctrlKey) || document.querySelector('[data-search="hero"]')) return;
      e.preventDefault();
      const inline = document.querySelector<HTMLInputElement>('[data-search="header"] input');
      if (inline?.offsetParent) {
        inline.focus();
        inline.select();
      } else {
        setSheetOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Keep the page behind the panel from scrolling, and close the panel if the screen widens past it
  useEffect(() => {
    if (!sheetOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const wide = window.matchMedia('(min-width: 1024px)');
    const onWide = () => wide.matches && setSheetOpen(false);
    onWide();
    wide.addEventListener('change', onWide);
    return () => {
      document.body.style.overflow = previous;
      wide.removeEventListener('change', onWide);
    };
  }, [sheetOpen]);

  return (
    <>
      <div className="hidden w-56 lg:block xl:w-64">
        <GlobalSearch variant="header" />
      </div>

      <button
        type="button"
        onClick={() => setSheetOpen(true)}
        className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground lg:hidden"
        aria-label="Search tools"
        aria-haspopup="dialog"
        aria-expanded={sheetOpen}
      >
        <Search className="h-5 w-5" />
      </button>

      {sheetOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Search">
          <button type="button" className="absolute inset-0 bg-foreground/30 backdrop-blur-[2px]" onClick={() => setSheetOpen(false)} aria-label="Close search" tabIndex={-1} />
          <div className="relative border-b border-border bg-background px-4 pb-4 pt-3 shadow-lg">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-semibold">Search {siteName}</span>
              <button type="button" onClick={() => setSheetOpen(false)} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Close search">
                <X className="h-5 w-5" />
              </button>
            </div>
            <GlobalSearch variant="sheet" autoFocus="always" onClose={() => setSheetOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
