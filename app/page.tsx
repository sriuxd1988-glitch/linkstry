import { Fragment } from 'react';
import { AdSlot } from '@/components/site/AdSlot';
import { getSiteConfig } from '@/lib/site-config-server';
import { SITE_URL } from '@/lib/site';
import { HOME_SECTIONS, type HomeSectionId } from '@/lib/site-config';
import { Metadata } from 'next';
import { getToolsByCategory, getFeaturedTools, loadCategories } from '@/lib/tool-registry';
import Link from 'next/link';
import { ArrowRight, CheckCircle, ExternalLink, Sparkles } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { GlobalSearch } from '@/components/site/GlobalSearch';
import { YourTools } from '@/components/site/YourTools';
import { buildSearchItems } from '@/lib/search-index';
import { NexsasButton, NexsasSectionBadge } from '@/components/ui/NexsasButton';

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
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-10">
              <NexsasSectionBadge>Curated Highlights</NexsasSectionBadge>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mt-2">
                <h2 className="text-3xl sm:text-4xl font-bold tracking-tight">{title}</h2>
                <Link href="/tools" className="text-sm font-semibold text-primary hover:text-primary-hover flex items-center gap-1.5 transition-colors">
                  View All Tools <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {featuredTools.map((tool) => (
                <Link
                  key={tool.id}
                  href={`/tools/${tool.slug}`}
                  className="rounded-3xl border border-border bg-card p-7 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-pop group relative flex flex-col justify-between"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 group-hover:bg-primary group-hover:text-white transition-all duration-300">
                      <CheckCircle className="h-6 w-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors">
                        {tool.name}
                      </h3>
                      <p className="mt-1.5 text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                        {tool.shortDesc}
                      </p>
                    </div>
                  </div>
                  <div className="mt-5 pt-4 border-t border-border/60 flex items-center justify-between text-xs font-medium text-muted-foreground">
                    <span className="px-2.5 py-1 bg-muted/60 rounded-full font-semibold">{tool.category}</span>
                    <span className="text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform flex items-center gap-1">Open Tool →</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      ),
    categories: (title) => (
      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-12">
            <NexsasSectionBadge>Explore Collections</NexsasSectionBadge>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">{title}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-5">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="border border-border rounded-3xl p-6 text-center hover:border-primary/60 hover:shadow-pop transition-all duration-300 group bg-card shadow-card hover:-translate-y-1.5 flex flex-col items-center justify-between"
              >
                <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4 group-hover:scale-110 group-hover:bg-primary group-hover:text-white transition-all duration-300">
                  <CheckCircle className="h-7 w-7" />
                </div>
                <div>
                  <h3 className="font-bold text-lg mb-1 group-hover:text-primary transition-colors">{category.name}</h3>
                  <p className="text-xs text-muted-foreground mb-3 line-clamp-2">{category.description}</p>
                </div>
                <span className="text-xs font-semibold px-3 py-1 bg-muted/60 rounded-full text-foreground/80">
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
      <section className="bg-hero-glow py-20 lg:py-28 relative overflow-hidden">
        <div className="container mx-auto px-4 text-center relative z-10">
          <NexsasSectionBadge>449+ Free Online Utilities</NexsasSectionBadge>
          <h1 className="mb-6 text-4xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-foreground leading-[1.08]">
            {home.heroTitle}
            {home.heroHighlight && (
              <>
                <br />
                <span className="text-[#864FFE]">{home.heroHighlight}</span>
              </>
            )}
          </h1>
          {home.heroText && (
            <p className="text-lg lg:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              {home.heroText.replaceAll('{count}', String(allTools.length))}
            </p>
          )}
          <div className="mb-10 max-w-2xl mx-auto">
            <GlobalSearch items={searchItems} popular={popular} autoFocus="desktop" shortcuts />
          </div>
          {buttons.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {buttons.map((b, i) => (
                <NexsasButton
                  key={b.href + i}
                  href={b.href}
                  variant={i === 0 ? 'primary' : 'secondary'}
                  size="lg"
                >
                  {b.label}
                </NexsasButton>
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
