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

  if (slug === 'calculators') {
    return {
      title: 'Free Online Calculators - EMI, GST, BMI, Interest & More',
      description: `${category.toolCount} free calculators for loans, interest, tax, shopping, health, maths and dates - with formulas, step-by-step working and charts. Results update as you type.`,
    };
  }
  return {
    title: category.name,
    description: category.description || `Browse ${category.toolCount} tools in the ${category.name} category.`,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const category = await loadCategoryWithTools(slug);

  if (!category) {
    notFound();
  }

  if (slug === 'calculators') {
    const trending = await trendingTools('calculators').catch(() => []);
    return (
      <div className="min-h-screen bg-background">
        <SiteHeader active="categories" />
        <main>
          <CalculatorsHub tools={category.tools} trending={trending} />
        </main>
        <SiteFooter />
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
              className="border border-input rounded-lg p-4 hover:border-primary/50 hover:bg-accent/50 transition-all group"
            >
              <h2 className="font-medium group-hover:text-primary transition-colors">
                {tool.name}
                <AccessBadge access={tool.access} />
              </h2>
              <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{tool.shortDesc}</p>
              <div className="mt-2 text-xs text-muted-foreground">
                <span className="px-2 py-0.5 bg-muted rounded mr-2">{tool.type}</span>
                <span className="px-2 py-0.5 bg-muted rounded">{tool.mode}</span>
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
    </div>
  );
}

export async function generateStaticParams() {
  const categories = await loadCategories();
  return categories.map((cat) => ({ slug: cat.slug }));
}