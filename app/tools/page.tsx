import { Metadata } from 'next';
import { AccessBadge } from '@/components/tools/AccessBadge';
import { loadToolsByCategory } from '@/lib/tool-registry';
import { LIST_SEO, fill } from '@/lib/seo-pages';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';

export async function generateMetadata(): Promise<Metadata> {
  const count = await prisma.tool.count({ where: { status: 'PUBLISHED' } }).catch(() => 400);
  return {
    title: LIST_SEO.tools.title,
    description: fill(LIST_SEO.tools.description, count),
    // Search results (?q=) all point search engines at the main list
    alternates: { canonical: '/tools' },
  };
}

interface AllToolsPageProps {
  searchParams: Promise<{ q?: string }>;
}

export default async function AllToolsPage({ searchParams }: AllToolsPageProps) {
  const { q } = await searchParams;
  const query = q?.trim().slice(0, 100) || '';
  const toolsByCategory = await loadToolsByCategory(query || undefined);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader active="tools" />

      <main className="container mx-auto px-4 py-12">
        {/* Page Header */}
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold mb-4">All Tools</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Explore our complete collection of free online tools, organized by category.
          </p>
        </div>

        {/* Search */}
        <form action="/tools" method="get" role="search" className="relative max-w-xl mx-auto mb-12">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search for a tool..."
            aria-label="Search tools"
            className="w-full pl-12 pr-4 py-3 border border-input bg-background rounded-lg focus:ring-2 focus:ring-ring focus:border-transparent"
          />
        </form>

        {query && (
          <p className="text-center text-muted-foreground -mt-8 mb-12">
            {toolsByCategory.length === 0 ? 'No tools match' : 'Results for'} &ldquo;{query}&rdquo;{' '}
            <Link href="/tools" className="text-primary hover:underline">Clear</Link>
          </p>
        )}

        {/* Categories with tools */}
        <div className="space-y-16">
          {toolsByCategory.map(({ slug: categorySlug, name, tools }) => (
            <section key={categorySlug} id={categorySlug}>
              <div className="flex items-center justify-between mb-6 border-b border-border pb-4">
                <div>
                  <h2 className="text-2xl font-bold">{name}</h2>
                  <p className="text-muted-foreground text-sm">{tools.length} {tools.length === 1 ? 'tool' : 'tools'}</p>
                </div>
                <Link
                  href={`/categories/${categorySlug}`}
                  className="text-sm text-primary hover:underline flex items-center gap-1"
                >
                  View Category <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {tools.map((tool) => (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.slug}`}
                    className="rounded-xl border border-border bg-card p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-pop group"
                  >
                    <h3 className="font-medium group-hover:text-primary transition-colors">
                      {tool.name}
                      <AccessBadge access={tool.access} />
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{tool.shortDesc}</p>
                    <div className="mt-2 text-xs text-muted-foreground">
                      <span className="px-2 py-0.5 bg-muted rounded">{tool.type}</span>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}