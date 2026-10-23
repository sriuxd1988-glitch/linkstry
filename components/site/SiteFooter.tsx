import Link from 'next/link';
import { CheckCircle } from 'lucide-react';

const GROUPS = [
  {
    title: 'Tools',
    links: [
      { href: '/tools', label: 'All Tools' },
      { href: '/categories', label: 'Categories' },
      { href: '/blog', label: 'Guides' },
      { href: '/sitemap', label: 'Sitemap' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/about', label: 'About Us' },
      { href: '/contact', label: 'Contact' },
      { href: '/contact?topic=tool-request', label: 'Suggest a Tool' },
    ],
  },
  {
    title: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy Policy' },
      { href: '/terms', label: 'Terms of Service' },
      { href: '/cookies', label: 'Cookies Policy' },
    ],
  },
];

/** The site-wide footer, shared by every public page */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border bg-muted/30">
      <div className="container mx-auto px-4 py-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" className="inline-flex items-center gap-2 text-xl font-bold text-primary">
              <CheckCircle className="h-5 w-5" aria-hidden />
              AllTools
            </Link>
            <p className="mt-2 max-w-xs text-sm text-muted-foreground">Free, fast and private online tools. No sign-up, and most run right in your browser.</p>
          </div>
          {GROUPS.map((g) => (
            <nav key={g.title} aria-label={g.title}>
              <h2 className="mb-3 text-sm font-semibold">{g.title}</h2>
              <ul className="space-y-2 text-sm">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-muted-foreground hover:text-foreground">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-8 border-t border-border pt-6 text-center text-sm text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} AllTools. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}
