import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SitePage } from '@/components/site/SitePage';
import { renderMarkdown } from '@/lib/markdown';
import { getPage, loadPages } from '@/lib/pages';

interface Props {
  params: Promise<{ slug: string }>;
}

// Privacy, terms, cookies and pages made in the admin panel live at the top level (yoursite.com/refund-policy).
// Every published page is pre-rendered; saving in the admin refreshes it at once.
export async function generateStaticParams() {
  try {
    return (await loadPages()).map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}
export const revalidate = 3600;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).slug);
  if (!page) return { title: 'Page not found', robots: { index: false } };
  return {
    title: page.seoTitle || page.title,
    description: page.summary || undefined,
    alternates: { canonical: `/${page.slug}` },
    robots: page.robots,
  };
}

export default async function ContentPage({ params }: Props) {
  const page = await getPage((await params).slug);
  if (!page) notFound();
  return (
    <SitePage title={page.title} intro={page.summary || undefined}>
      {/* Rendered by lib/markdown.ts, which escapes any HTML and drops unsafe links */}
      <div className="space-y-6 [&_blockquote]:border-l-4 [&_blockquote]:border-primary/40 [&_blockquote]:pl-4 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-semibold [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_th]:text-left" dangerouslySetInnerHTML={{ __html: renderMarkdown(page.content) }} />
      <p className="text-sm text-muted-foreground">Last updated: {new Date(page.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.</p>
    </SitePage>
  );
}
