import { Metadata } from 'next';
import { AccessBadge } from '@/components/tools/AccessBadge';
import { notFound } from 'next/navigation';
import { loadCategoryWithTools, loadCategories } from '@/lib/tool-registry';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { CalculatorsHub } from '@/components/calculators/CalculatorsHub';
import { trendingTools } from '@/lib/tool-events';
import { CATEGORY_SEO, fill } from '@/lib/seo-pages';
import { SITE_URL } from '@/lib/site';

// Re-render from the database at most once a minute
export const revalidate = 60;

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = await loadCategoryWithTools(slug);

  if (!category) {
    return { title: 'Category Not Found' };
  }

  // Written for search in lib/seo-pages.ts; categories added later fall back to their own name and description
  const seo = CATEGORY_SEO[slug];
  const title = seo?.title ?? `${category.name} – Free Online Tools`;
  const description = seo ? fill(seo.description, category.toolCount) : category.description || `Browse ${category.toolCount} free online tools in ${category.name}.`;
  return {
    title,
    description,
    alternates: { canonical: `/categories/${slug}` },
    openGraph: { title, description, type: 'website', url: `/categories/${slug}` },
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = await loadCategoryWithTools(slug);

  if (!category) {
    notFound();
  }

  // The category as a collection of tools, with its breadcrumb, for search results
  const jsonLd = (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify([
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: CATEGORY_SEO[slug]?.title ?? category.name,
            url: `${SITE_URL}/categories/${slug}`,
            mainEntity: {
              '@type': 'ItemList',
              numberOfItems: category.tools.length,
              itemListElement: category.tools.slice(0, 100).map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, url: `${SITE_URL}/tools/${t.slug}` })),
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
              { '@type': 'ListItem', position: 2, name: 'Categories', item: `${SITE_URL}/categories` },
              { '@type': 'ListItem', position: 3, name: category.name, item: `${SITE_URL}/categories/${slug}` },
            ],
          },
        ]).replace(/</g, '\\u003c'),
      }}
    />
  );

  if (slug === 'calculators') {
    const trending = await trendingTools('calculators').catch(() => []);
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader active="categories" />
        <main>
          <CalculatorsHub tools={category.tools} trending={trending} />
        </main>
        <SiteFooter />
        {jsonLd}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader active="categories" />

      <main className="container mx-auto px-4 py-12">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-8" aria-label="Breadcrumb">
          <Link href="/" className="hover:text-foreground">Home</Link>
          <ArrowLeft className="h-4 w-4 rotate-180" />
          <Link href="/categories" className="hover:text-foreground">Categories</Link>
          <ArrowLeft className="h-4 w-4 rotate-180" />
          <span className="text-foreground font-medium">{category.name}</span>
        </nav>

        {/* Category Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">{category.name}</h1>
          {category.description && (
            <p className="text-lg text-muted-foreground max-w-2xl">{category.description}</p>
          )}
          <div className="mt-4 flex items-center gap-4 text-sm text-muted-foreground">
            <span>{category.toolCount} {category.toolCount === 1 ? 'tool' : 'tools'}</span>
          </div>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {category.tools.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.slug}`}
              className="rounded-xl border border-border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop group"
            >
              <h2 className="font-medium group-hover:text-primary transition-colors">
                {tool.name}
                <AccessBadge access={tool.access} />
              </h2>
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{tool.shortDesc}</p>
              <div className="mt-3 pt-2.5 border-t border-border/50 flex items-center justify-between text-xs text-muted-foreground">
                <span className="px-2 py-0.5 bg-muted/70 rounded-md font-medium text-[11px]">Free Tool</span>
                <span className="font-semibold text-primary group-hover:translate-x-0.5 transition-transform">Use tool →</span>
              </div>
            </Link>
          ))}
        </div>

        {category.tools.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            <p>No tools available in this category yet.</p>
          </div>
        )}

        {/* Back to Categories */}
        <div className="mt-12">
          <Link
            href="/categories"
            className="inline-flex items-center gap-2 text-primary hover:underline"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Categories
          </Link>
        </div>
      </main>

      <SiteFooter />
      {jsonLd}
    </div>
  );
}

export async function generateStaticParams() {
  try {
    const categories = await loadCategories();
    return categories.map((cat) => ({ slug: cat.slug }));
  } catch {
    return [];
  }
}