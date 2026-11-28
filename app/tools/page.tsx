import { Metadata } from 'next';
import { AccessBadge } from '@/components/tools/AccessBadge';
import { loadToolsByCategory } from '@/lib/tool-registry';
import { LIST_SEO, fill } from '@/lib/seo-pages';
import { prisma } from '@/lib/prisma';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';
import { NexsasSectionBadge } from '@/components/ui/NexsasButton';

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

      <main className="container mx-auto px-4 py-16">
        {/* Page Header */}
        <div className="mb-14 text-center">
          <NexsasSectionBadge>Complete Catalog</NexsasSectionBadge>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground mb-4">All Online Tools</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Explore our complete collection of free online tools and utilities, meticulously organized by category.
          </p>
        </div>

        {/* Search */}
        <form action="/tools" method="get" role="search" className="relative max-w-xl mx-auto mb-14">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search across 449+ tools..."
            aria-label="Search tools"
            className="w-full pl-13 pr-6 py-3.5 border border-border bg-card rounded-full shadow-[0_2px_12px_rgba(0,0,0,0.04)] text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-[#864FFE] focus:ring-4 focus:ring-[#864FFE]/15 transition-all text-sm sm:text-base"
          />
        </form>

        {query && (
          <p className="text-center text-muted-foreground -mt-10 mb-14">
            {toolsByCategory.length === 0 ? 'No tools match' : 'Results for'} &ldquo;{query}&rdquo;{' '}
            <Link href="/tools" className="text-primary hover:underline font-semibold ml-1">Clear Search</Link>
          </p>
        )}

        {/* Categories with tools */}
        <div className="space-y-16">
          {toolsByCategory.map(({ slug: categorySlug, name, tools }) => (
            <section key={categorySlug} id={categorySlug}>
              <div className="flex items-center justify-between mb-8 border-b border-border/80 pb-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">{name}</h2>
                  <p className="text-muted-foreground text-sm mt-0.5">{tools.length} {tools.length === 1 ? 'tool' : 'tools'}</p>
                </div>
                <Link
                  href={`/categories/${categorySlug}`}
                  className="text-sm font-semibold text-primary hover:text-primary-hover flex items-center gap-1.5 transition-colors"
                >
                  View Category <ArrowRight className="h-4 w-4" />
                </Link>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {tools.map((tool) => (
                  <Link
                    key={tool.id}
                    href={`/tools/${tool.slug}`}
                    className="rounded-3xl border border-border bg-card p-6 shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-primary/60 hover:shadow-pop group flex flex-col justify-between"
                  >
                    <div>
                      <h3 className="font-bold text-lg text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                        <span>{tool.name}</span>
                        <AccessBadge access={tool.access} />
                      </h3>
                      <p className="mt-2 text-sm text-muted-foreground line-clamp-2 leading-relaxed">{tool.shortDesc}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-border/50 flex items-center justify-between text-xs font-medium text-muted-foreground">
                      <span className="px-2.5 py-0.5 bg-muted/60 rounded-full">{tool.type}</span>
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