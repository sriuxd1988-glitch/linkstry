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
 * The site-wide header, shared by every public page, with the announcement bar above it:
 * logo, search box, menu links, light/dark switch, Log in / Sign up. The menu links and which controls show come from
 * the Header settings in the admin panel. Below laptop width the links move to a second row.
 */
export function SiteHeader({ active }: { active?: SiteSection }) {
  const { header, announcement } = useSiteConfig();
  const pathname = usePathname() ?? '';

  return (
    <>
      <AnnouncementBar announcement={announcement} />
      <header className="sticky top-0 z-50 backdrop-blur-md bg-background/85 border-b border-border/80 transition-all">
        <div className="container mx-auto flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 lg:flex-nowrap lg:gap-x-5 lg:py-4 xl:gap-x-6">
          <SiteLogoLink className="shrink-0" />
          {header.showSearch && (
            <div className="shrink-0 lg:w-56 xl:w-72">
              <HeaderSearch />
            </div>
          )}
          {header.links.length > 0 && (
            <nav className="order-last flex w-full items-center justify-around gap-x-3 overflow-x-auto whitespace-nowrap text-sm sm:justify-center sm:gap-x-8 lg:order-none lg:ml-auto lg:w-auto lg:justify-end lg:gap-x-5 xl:gap-x-7">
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
          {/* On phones the links sit on their own row, so this group is pushed to the right of the logo and search */}
          <div className={cn('ml-auto flex shrink-0 items-center gap-1 sm:gap-2', header.links.length > 0 && 'lg:ml-0')}>
            <ThemeToggle />
            <AccountButton showButton={header.showLogin} />
          </div>
        </div>
      </header>
    </>
  );
}
