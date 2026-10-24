import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ExternalLink } from 'lucide-react';
import { loadToolBySlug } from '@/lib/tool-registry';
import { ToolEngine } from '@/components/tools/ToolEngine';
import { EmbedShell } from '@/components/tools/EmbedShell';
import { SITE_URL } from '@/lib/site';
import { isEmbeddable } from '@/lib/embed';
import { BrandText } from '@/components/site/SiteConfigProvider';

// Re-render from the database at most once a minute
export const revalidate = 60;

interface EmbedPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: EmbedPageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = await loadToolBySlug(slug);
  if (!tool || !isEmbeddable(tool)) return { title: 'Tool Not Found', robots: 'noindex' };
  // The full page is the one search engines should show
  return { title: tool.name, description: tool.shortDesc, robots: 'noindex, follow', alternates: { canonical: `/tools/${tool.slug}` } };
}

/** A calculator on its own, for other websites to show in an iframe */
export default async function EmbedPage({ params }: EmbedPageProps) {
  const { slug } = await params;
  const tool = await loadToolBySlug(slug);
  if (!tool || !isEmbeddable(tool)) notFound();

  return (
    <EmbedShell slug={tool.slug}>
      <main className="bg-background p-4">
        <ToolEngine tool={tool} embedded />
        <footer className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <span>
            Powered by{' '}
            <a href={SITE_URL} target="_blank" rel="noopener" className="font-medium text-foreground hover:text-primary">
              <BrandText field="siteName" />
            </a>
          </span>
          <a href={`${SITE_URL}/tools/${tool.slug}`} target="_blank" rel="noopener" className="inline-flex items-center gap-1 hover:text-primary">
            Full calculator with guide <ExternalLink className="h-3 w-3" />
          </a>
        </footer>
      </main>
    </EmbedShell>
  );
}
