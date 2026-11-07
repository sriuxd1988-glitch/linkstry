import { Fragment } from 'react';
import { AdSlot } from '@/components/site/AdSlot';
import { getSiteConfig } from '@/lib/site-config-server';
import { SITE_URL } from '@/lib/site';
import { HOME_SECTIONS, type HomeSectionId } from '@/lib/site-config';
import { Metadata } from 'next';
import { getToolsByCategory, getFeaturedTools, loadCategories } from '@/lib/tool-registry';
import Link from 'next/link';
import { ArrowRight, CheckCircle, ExternalLink } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { GlobalSearch } from '@/components/site/GlobalSearch';
import { YourTools } from '@/components/site/YourTools';
import { buildSearchItems } from '@/lib/search-index';

// Re-render from the database at most once a minute
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const { branding } = await getSiteConfig();
  const title = `${branding.siteName} - ${branding.tagline}`;
  return {
    // The full title, without the "| Site name" template
    title: { absolute: title },
    description: branding.description,
    keywords: ['online tools', 'developer tools', 'text encoder', 'image compressor', 'JSON formatter', 'base64', 'URL encoder', 'network tools', 'unit converter'],
    openGraph: { title, description: branding.description, type: 'website' },
    alternates: { canonical: '/' },
  };
}

const CATEGORY_ICONS: Record<string, string> = {
  'network-dns-ip': 'Globe',
  'encoding-text-unicode': 'Type',
  'image-tools': 'Image',
  'code-data-converters': 'Code',
  'seo-web-generators': 'Search',
  'developer-security': 'Terminal',
  'security-hashing': 'Shield',
  'unit-converters': 'Scale',
  'url-domains': 'Link',
  'fun-utilities': 'Gamepad2',
  calculators: 'Calculator',
  'pdf-tools': 'FileText',
};

export default async function HomePage() {
  const { home, branding } = await getSiteConfig();
  const [toolsByCategory, featuredTools, categories, searchItems] = await Promise.all([
    getToolsByCategory(),
    getFeaturedTools(home.featuredCount),
    loadCategories(),
    buildSearchItems(),
  ]);

  const allTools = Object.values(toolsByCategory).flat();
  const popular = home.showPopular ? featuredTools.slice(0, 5).map((t) => ({ title: t.name, href: `/tools/${t.slug}` })) : [];
  const buttons = [home.primaryButton, home.secondaryButton].filter((b) => b.label && b.href);

  // Each homepage section, in the order and with the titles set in the admin panel
  const sections: Record<HomeSectionId, (title: string) => React.ReactNode> = {
    recent: () => <YourTools tools={allTools.map((t) => ({ slug: t.slug, name: t.name, shortDesc: t.shortDesc, category: t.category }))} />,
    featured: (title) =>
      featuredTools.length > 0 && (
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="flex items-center justify-between mb-8">
              <h2 className="text-h2 font-bold">{title}</h2>
              <Link href="/tools" className="text-sm text-primary hover:underline flex items-center gap-1">
                View All <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {featuredTools.map((tool) => (
                <Link
                  key={tool.id}
                  href={`/tools/${tool.slug}`}
                  className="rounded-xl border border-border bg-card p-6 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop group"
                >
                  <div className="flex items-start gap-4">
                    <div className="p-3 bg-primary/10 rounded-lg text-primary">
                      <CheckCircle className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-lg group-hover:text-primary transition-colors">
                        {tool.name}
                      </h3>
                      <p className="mt-1 text-sm text-muted-foreground line-clamp-2">
                        {tool.shortDesc}
                      </p>
                      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="px-2 py-0.5 bg-muted rounded">{tool.category}</span>
                        <span className="px-2 py-0.5 bg-muted rounded">{tool.type}</span>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ),
    categories: (title) => (
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4">
          <h2 className="text-h2 font-bold text-center mb-12">{title}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="border border-border rounded-xl p-6 text-center hover:border-primary/50 hover:shadow-pop transition-all group bg-card shadow-card hover:-translate-y-0.5"
              >
                <div className="p-3 bg-primary/10 rounded-lg text-primary mx-auto mb-4 w-fit group-hover:scale-110 transition-transform">
                  <CheckCircle className="h-8 w-8" />
                </div>
                <h3 className="font-semibold text-lg mb-1">{category.name}</h3>
                <p className="text-sm text-muted-foreground mb-3 line-clamp-1">{category.description}</p>
                <span className="text-xs text-muted-foreground">
                  {category.toolCount} tools
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    ),
    allTools: (title) => (
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-h2 font-bold mb-8">{title}</h2>
          <div className="space-y-12">
            {Object.entries(toolsByCategory).map(([categorySlug, tools]) => {
              const category = categories.find(c => c.slug === categorySlug);
              if (!category) return null;

              return (
                <section key={categorySlug} id={categorySlug}>
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-primary/10 rounded-lg text-primary">
                        <CheckCircle className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-2xl font-bold">{category.name}</h3>
                        <p className="text-muted-foreground text-sm">{category.description}</p>
                      </div>
                    </div>
                    <Link
                      href={`/categories/${categorySlug}`}
                      className="text-sm text-primary hover:underline flex items-center gap-1"
                    >
                      View All <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {tools.slice(0, 9).map((tool) => (
                      <Link
                        key={tool.id}
                        href={`/tools/${tool.slug}`}
                        className="rounded-xl border border-border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop"
                      >
                        <h4 className="font-medium group-hover:text-primary transition-colors">{tool.name}</h4>
                        <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{tool.shortDesc}</p>
                      </Link>
                    ))}
                    {tools.length > 9 && (
                      <Link
                        href={`/categories/${categorySlug}`}
                        className="border border-dashed border-input rounded-lg p-4 text-center text-primary hover:bg-primary/5 transition-colors"
                      >
                        + {tools.length - 9} more tools
                      </Link>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </section>
    ),
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <SiteHeader />

      {/* Hero Section */}
      <section className="bg-hero-glow py-20 lg:py-32">
        <div className="container mx-auto px-4 text-center">
          <h1 className="mb-6 text-display font-bold">
            {home.heroTitle}
            {home.heroHighlight && (
              <>
                <br />
                <span className="text-primary">{home.heroHighlight}</span>
              </>
            )}
          </h1>
          {home.heroText && (
            <p className="text-xl lg:text-2xl text-muted-foreground max-w-3xl mx-auto mb-8">
              {home.heroText.replaceAll('{count}', String(allTools.length))}
            </p>
          )}
          <div className="mb-10">
            <GlobalSearch items={searchItems} popular={popular} autoFocus="desktop" shortcuts />
          </div>
          {buttons.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {buttons.map((b, i) => (
                <Link
                  key={b.href + i}
                  href={b.href}
                  className={
                    i === 0
                      ? 'px-8 py-4 bg-primary text-primary-foreground rounded-full font-medium text-lg hover:bg-primary-hover transition-colors flex items-center gap-2'
                      : 'px-8 py-4 border border-input bg-background text-foreground rounded-full font-medium text-lg hover:bg-accent transition-colors'
                  }
                >
                  {b.label}
                  {i === 0 && <ArrowRight className="h-5 w-5" />}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <div className="container mx-auto px-4">
        <AdSlot placement="home-middle" className="mx-auto max-w-4xl" />
      </div>

      {home.sections
        .filter((sec) => sec.enabled)
        .map((sec) => (
          <Fragment key={sec.id}>{sections[sec.id](sec.title || HOME_SECTIONS[sec.id])}</Fragment>
        ))}

      <SiteFooter />
      {/* The site and its search box for search results (sitelinks search box), and who runs it */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: branding.siteName,
              url: SITE_URL,
              description: branding.description,
              inLanguage: 'en',
              potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${SITE_URL}/tools?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
            },
            {
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: branding.siteName,
              url: SITE_URL,
              logo: `${SITE_URL}/apple-icon`,
            },
          ]).replace(/</g, '\\u003c'),
        }}
      />
    </div>
  );
}
