import Link from 'next/link';
import { AdSlot } from '@/components/site/AdSlot';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadToolBySlug, loadToolsByCategory } from '@/lib/tool-registry';
import { ToolEngine } from '@/components/tools/ToolEngine';
import { CategorySidebar } from '@/components/tools/CategorySidebar';
import { ToolGuide } from '@/components/tools/ToolGuide';
import { HelpfulVote } from '@/components/tools/HelpfulVote';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { ArrowRight, BookOpen, MessageSquareWarning } from 'lucide-react';
import { guideForTool } from '@/lib/blog/posts';
import { relatedTools } from '@/lib/related';
import { ALIASES, applicationCategory, keywordsFor, seoDescription, seoTitle } from '@/lib/seo-keywords';
import { SITE_URL } from '@/lib/site';

// Re-render from the database at most once a minute
export const revalidate = 60;

interface ToolPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ToolPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = await loadToolBySlug(slug);

  if (!tool || tool.status !== 'PUBLISHED') {
    return { title: 'Tool Not Found' };
  }

  const seo = tool.seo;
  // Written for search (lib/seo-keywords.ts) unless the tool's SEO tab in the admin sets its own
  const input = { slug: tool.slug, name: tool.name, shortDesc: tool.shortDesc, categorySlug: tool.categorySlug, mode: tool.mode, processorConfig: tool.processorConfig };
  const title = seo?.title || seoTitle(input);
  const description = seo?.description || seoDescription(input);
  const { primary, secondary } = keywordsFor(input);

  return {
    // The root layout's title template appends "| Site name"
    title,
    description,
    keywords: [primary, ...secondary],
    alternates: { canonical: seo?.canonical || `/tools/${tool.slug}` },
    robots: seo?.robots || 'index, follow',
    openGraph: {
      title: seo?.ogTitle || title,
      description: seo?.ogDescription || description,
      type: 'website',
      url: `/tools/${tool.slug}`,
      images: [{ url: seo?.ogImage || `/og/tools/${tool.slug}`, width: 1200, height: 630, alt: tool.name }],
    },
    twitter: {
      card: (seo?.twitterCard as 'summary' | 'summary_large_image' | undefined) || 'summary_large_image',
      title: seo?.twitterTitle || title,
      description: seo?.twitterDescription || description,
      images: [seo?.twitterImage || seo?.ogImage || `/og/tools/${tool.slug}`],
    },
  };
}

export default async function ToolPage({ params }: ToolPageProps) {
  const { slug } = await params;
  const tool = await loadToolBySlug(slug);

  if (!tool || tool.status !== 'PUBLISHED') {
    notFound();
  }

  const categories = await loadToolsByCategory();
  const seoInput = { slug: tool.slug, name: tool.name, shortDesc: tool.shortDesc, categorySlug: tool.categorySlug, mode: tool.mode, processorConfig: tool.processorConfig };
  const aliases = ALIASES[tool.slug] ?? [];
  const guide = await guideForTool(tool.slug);
  const related = relatedTools(
    { slug: tool.slug, name: tool.name, shortDesc: tool.shortDesc, categorySlug: tool.categorySlug },
    categories.flatMap((c) => c.tools.map((t) => ({ slug: t.slug, name: t.name, shortDesc: t.shortDesc, categorySlug: c.slug, category: c.name })))
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Header/Nav */}
      <SiteHeader active="tools" />

      {/* FAQ rich results for search engines */}
      {tool.faqs && tool.faqs.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: tool.faqs.map((f) => ({
                '@type': 'Question',
                name: f.question,
                acceptedAnswer: { '@type': 'Answer', text: f.answer },
              })),
            }).replace(/</g, '\\u003c'),
          }}
        />
      )}

      {/* The tool as a free web app, and its place in the site, for search results */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([
            {
              '@context': 'https://schema.org',
              '@type': 'WebApplication',
              name: tool.name,
              alternateName: ALIASES[tool.slug],
              url: `${SITE_URL}/tools/${tool.slug}`,
              description: tool.seo?.description || seoDescription(seoInput),
              applicationCategory: applicationCategory(seoInput),
              operatingSystem: 'Any',
              browserRequirements: 'Requires a modern web browser with JavaScript',
              isAccessibleForFree: tool.access === 'PUBLIC' || tool.access === 'FREE' || !tool.access,
              offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
              image: `${SITE_URL}/og/tools/${tool.slug}`,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
                { '@type': 'ListItem', position: 2, name: tool.category, item: `${SITE_URL}/categories/${tool.categorySlug}` },
                { '@type': 'ListItem', position: 3, name: tool.name, item: `${SITE_URL}/tools/${tool.slug}` },
              ],
            },
          ]).replace(/</g, '\\u003c'),
        }}
      />

      {/* JSON-LD structured data */}
      {tool.seo?.structuredData && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(tool.seo.structuredData).replace(/</g, '\\u003c') }}
        />
      )}

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Sidebar */}
          <aside className="lg:col-span-1 space-y-6">
            {/* Category Navigation: each category expands to list its tools */}
            <CategorySidebar
              categories={categories.map((c) => ({
                slug: c.slug,
                name: c.name,
                tools: c.tools.map((t) => ({ slug: t.slug, name: t.name })),
              }))}
              currentCategory={tool.categorySlug}
              currentTool={tool.slug}
            />

            {/* Tool Info Card */}
            <div className="border border-input rounded-lg p-4">
              <h3 className="font-semibold mb-3">About this Tool</h3>
              <p className="text-sm text-muted-foreground">{tool.shortDesc}</p>
              {aliases.length > 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                  <span className="font-medium text-foreground">Also known as:</span> {aliases.join(', ')}
                </p>
              )}
              <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <span className="px-2 py-0.5 bg-muted rounded">{tool.type}</span>
                <span className="px-2 py-0.5 bg-muted rounded">{tool.mode}</span>
              </div>
              {guide && (
                <Link href={`/blog/${guide.slug}`} className="mt-4 flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                  <BookOpen className="h-4 w-4" /> Read the full {tool.name} guide
                </Link>
              )}
              <Link href={`/contact?topic=bug&tool=${tool.slug}`} className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                <MessageSquareWarning className="h-4 w-4" /> Report a problem with this tool
              </Link>
            </div>
          </aside>

          {/* Tool Content */}
          <div className="lg:col-span-3">
            <AdSlot placement="tool-top" className="mt-0" />
            <ToolEngine tool={tool} />
            <ToolGuide tool={tool} />
            <AdSlot placement="tool-bottom" />
            {tool.processorConfig?.layout === 'calculator' && <HelpfulVote slug={tool.slug} />}
            {related.length > 0 && (
              <section className="mt-12 border-t border-border pt-8" aria-labelledby="related-title">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="related-title" className="text-2xl font-bold">Related tools</h2>
                  <Link href={`/categories/${tool.categorySlug}`} className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
                    All {tool.category} tools <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {related.map((t) => (
                    <Link key={t.slug} href={`/tools/${t.slug}`} className="group rounded-xl border border-border p-4 transition-all hover:border-primary/50 hover:shadow-pop bg-card shadow-card hover:-translate-y-0.5">
                      <span className="font-semibold group-hover:text-primary">{t.name}</span>
                      <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">{t.shortDesc}</span>
                      {t.categorySlug !== tool.categorySlug && <span className="mt-2 inline-block rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">{t.category}</span>}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

// Generate static params for SSG (optional - for better performance)
export async function generateStaticParams() {
  // In production, you might want to pre-render popular tools
  // For now, we'll use dynamic rendering
  return [];
}