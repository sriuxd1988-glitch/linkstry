import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { loadToolsByCategory } from '@/lib/tool-registry';
import { blogCategories } from '@/lib/blog/articles';
import { loadPosts } from '@/lib/blog/posts';
import { loadPages } from '@/lib/pages';

// Same schedule as sitemap.xml, so new tools appear without a deploy
export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Sitemap',
  description: 'Every tool, category and guide on Linkstry on one page.',
  alternates: { canonical: '/sitemap' },
};

const PAGES = [
  { href: '/', label: 'Home' },
  { href: '/tools', label: 'All tools' },
  { href: '/categories', label: 'Categories' },
  { href: '/blog', label: 'Guides' },
  { href: '/about', label: 'About us' },
  { href: '/contact', label: 'Contact' },
  { href: '/privacy', label: 'Privacy policy' },
  { href: '/terms', label: 'Terms of service' },
  { href: '/cookies', label: 'Cookies policy' },
];

const linkClass = 'text-muted-foreground hover:text-primary hover:underline';

/** A human-readable sitemap (the XML one for search engines is /sitemap.xml) */
export default async function SitemapPage() {
  const [groups, posts, pages] = await Promise.all([loadToolsByCategory(), loadPosts(), loadPages()]);
  const toolCount = groups.reduce((n, g) => n + g.tools.length, 0);
  const guides = blogCategories(posts)
    .filter((c) => c !== 'All Tools')
    .map((category) => ({ category, articles: posts.filter((a) => a.category === category) }));
  // Built-in pages first, then any pages made in the admin panel
  const listed = new Set(PAGES.map((p) => p.href));
  const allPages = [...PAGES.filter((p) => !['/privacy', '/terms', '/cookies'].includes(p.href) || pages.some((x) => `/${x.slug}` === p.href)), ...pages.filter((p) => !listed.has(`/${p.slug}`)).map((p) => ({ href: `/${p.slug}`, label: p.title }))];

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="container mx-auto px-4 py-12">
        <h1 className="mb-3 text-4xl font-bold">Sitemap</h1>
        <p className="mb-10 text-lg text-muted-foreground">
          All {toolCount} tools in {groups.length} categories, plus {posts.length} guides - everything on Linkstry on one page.
        </p>

        <nav aria-label="Site pages" className="mb-12">
          <h2 className="mb-3 text-2xl font-semibold">Pages</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {allPages.map((p) => (
              <li key={p.href}>
                <Link href={p.href} className={linkClass}>
                  {p.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <section aria-labelledby="sitemap-tools" className="mb-12">
          <h2 id="sitemap-tools" className="mb-6 text-2xl font-semibold">
            Tools
          </h2>
          <div className="space-y-10">
            {groups.map((g) => (
              <div key={g.slug}>
                <h3 className="mb-3 text-lg font-semibold">
                  <Link href={`/categories/${g.slug}`} className="hover:text-primary">
                    {g.name}
                  </Link>{' '}
                  <span className="text-sm font-normal text-muted-foreground">({g.tools.length})</span>
                </h3>
                <ul className="columns-1 gap-8 sm:columns-2 lg:columns-3 xl:columns-4">
                  {g.tools.map((t) => (
                    <li key={t.slug} className="break-inside-avoid py-1">
                      <Link href={`/tools/${t.slug}`} className={linkClass}>
                        {t.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="sitemap-guides">
          <h2 id="sitemap-guides" className="mb-6 text-2xl font-semibold">
            Guides
          </h2>
          <div className="space-y-10">
            {guides.map((g) => (
              <div key={g.category}>
                <h3 className="mb-3 text-lg font-semibold">
                  {g.category} <span className="text-sm font-normal text-muted-foreground">({g.articles.length})</span>
                </h3>
                <ul className="columns-1 gap-8 sm:columns-2 lg:columns-3 xl:columns-4">
                  {g.articles.map((a) => (
                    <li key={a.slug} className="break-inside-avoid py-1">
                      <Link href={`/blog/${a.slug}`} className={linkClass}>
                        {a.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
