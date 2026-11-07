import { Metadata } from 'next';
import { loadCategories } from '@/lib/tool-registry';
import { LIST_SEO, fill } from '@/lib/seo-pages';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { SiteHeader } from '@/components/site/SiteHeader';
import { SiteFooter } from '@/components/site/SiteFooter';

// Re-render from the database at most once a minute
export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const count = (await loadCategories().catch(() => [])).length || 12;
  return { title: LIST_SEO.categories.title, description: fill(LIST_SEO.categories.description, count), alternates: { canonical: '/categories' } };
}

export default async function CategoriesPage() {
  const categories = await loadCategories();

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader active="categories" />

      <main className="container mx-auto px-4 py-12">
        <div className="mb-12 text-center">
          <h1 className="text-4xl font-bold mb-4">Tool Categories</h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Browse our tools by category to find exactly what you need.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/categories/${category.slug}`}
              className="border border-border rounded-xl p-6 hover:border-primary/50 hover:bg-accent/50 hover:shadow-pop transition-all group bg-card shadow-card hover:-translate-y-0.5"
            >
              <h2 className="text-xl font-bold group-hover:text-primary transition-colors">{category.name}</h2>
              {category.description && (
                <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{category.description}</p>
              )}
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">{category.toolCount} tools</span>
                <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
              </div>
            </Link>
          ))}
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}