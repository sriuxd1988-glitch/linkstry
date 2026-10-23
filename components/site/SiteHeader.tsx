import Link from 'next/link';
import { CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { HeaderSearch } from './HeaderSearch';
import { ThemeToggle } from './ThemeToggle';

export type SiteSection = 'categories' | 'tools' | 'blog' | 'about';

const LINKS: { href: string; label: string; section: SiteSection }[] = [
  { href: '/categories', label: 'Categories', section: 'categories' },
  { href: '/tools', label: 'All Tools', section: 'tools' },
  { href: '/blog', label: 'Blog', section: 'blog' },
  { href: '/about', label: 'About', section: 'about' },
];

/** The site-wide header, shared by every public page. On phones the links move to a second row. */
export function SiteHeader({ active }: { active?: SiteSection }) {
  return (
    <header className="border-b border-border">
      <div className="container mx-auto flex flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2.5 sm:flex-nowrap sm:py-4">
        <Link href="/" className="flex shrink-0 items-center gap-1.5 text-xl font-bold text-primary sm:gap-2 sm:text-2xl">
          <CheckCircle className="h-5 w-5 sm:h-6 sm:w-6" />
          AllTools
        </Link>
        <nav className="order-last flex w-full items-center justify-around whitespace-nowrap text-sm sm:order-none sm:ml-auto sm:w-auto sm:justify-end sm:gap-8">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.section ? 'page' : undefined}
              className={cn(
                'py-1.5 transition-colors',
                active === l.section ? 'font-medium text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <HeaderSearch />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
