'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import type { NavLink } from '@/lib/site-config';
import { HeaderSearch } from './HeaderSearch';
import { ThemeToggle } from './ThemeToggle';
import { AccountButton } from './AccountButton';
import { AnnouncementBar } from './AnnouncementBar';
import { SiteLogoLink, useSiteConfig } from './SiteConfigProvider';

export type SiteSection = 'categories' | 'tools' | 'blog' | 'about';

const isExternal = (href: string) => /^(https?:|mailto:)/i.test(href);

/** A header link is current when the page is that link or below it; `active` covers pages outside every link */
function isCurrent(link: NavLink, pathname: string, active?: SiteSection) {
  if (isExternal(link.href)) return false;
  const path = link.href.split(/[?#]/)[0];
  if (path === '/') return pathname === '/';
  return pathname === path || pathname.startsWith(`${path}/`) || (!!active && path === `/${active}`);
}

/**
 * The site-wide header, shared by every public page, with the announcement bar above it.
 * The menu links and which controls show come from the Header settings in the admin panel.
 * On phones the links move to a second row.
 */
export function SiteHeader({ active }: { active?: SiteSection }) {
  const { header, announcement } = useSiteConfig();
  const pathname = usePathname() ?? '';

  return (
    <>
      <AnnouncementBar announcement={announcement} />
      <header className="border-b border-border">
        <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:flex-nowrap sm:py-4">
          <SiteLogoLink className="shrink-0" />
          {header.links.length > 0 && (
            <nav className="order-last flex w-full items-center justify-around gap-x-4 overflow-x-auto whitespace-nowrap text-sm sm:order-none sm:ml-auto sm:w-auto sm:justify-end sm:gap-8">
              {header.links.map((l, i) => {
                const current = isCurrent(l, pathname, active);
                return (
                  <Link
                    key={`${i}-${l.href}`}
                    href={l.href}
                    {...(l.newTab ? { target: '_blank', rel: 'noopener' } : {})}
                    aria-current={current ? 'page' : undefined}
                    className={cn('py-1.5 transition-colors', current ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground')}
                  >
                    {l.label}
                  </Link>
                );
              })}
            </nav>
          )}
          <div className={cn('flex items-center gap-1 sm:gap-2', header.links.length === 0 && 'ml-auto')}>
            {header.showSearch && <HeaderSearch />}
            <ThemeToggle />
            <AccountButton showButton={header.showLogin} />
          </div>
        </div>
      </header>
    </>
  );
}
