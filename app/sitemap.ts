import type { MetadataRoute } from 'next';
import { loadToolsByCategory } from '@/lib/tool-registry';
import { loadPosts } from '@/lib/blog/posts';
import { loadPages } from '@/lib/pages';
import { prisma } from '@/lib/prisma';
import { SITE_URL } from '@/lib/site';
import { getSiteConfig } from '@/lib/site-config-server';

// Rebuilt at most once an hour, so tools published from the admin appear without a deploy
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const url = (path: string) => `${SITE_URL}${path}`;
  const [groups, { plans }, posts, pages, updated] = await Promise.all([
    loadToolsByCategory(),
    getSiteConfig(),
    loadPosts(),
    loadPages(),
    // When each tool last changed, so search engines re-check edited pages sooner
    prisma.tool.findMany({ where: { status: 'PUBLISHED' }, select: { slug: true, updatedAt: true } }).catch(() => []),
  ]);
  const toolUpdated = new Map(updated.map((t) => [t.slug, t.updatedAt]));
  return [
    { url: url('/'), changeFrequency: 'weekly', priority: 1 },
    { url: url('/tools'), changeFrequency: 'weekly', priority: 0.9 },
    { url: url('/categories'), changeFrequency: 'weekly', priority: 0.8 },
    { url: url('/blog'), changeFrequency: 'weekly', priority: 0.8 },
    ...(plans.pricingPage ? [{ url: url('/pricing'), changeFrequency: 'monthly' as const, priority: 0.6 }] : []),
    ...['/about', '/contact', '/sitemap'].map((p) => ({ url: url(p), changeFrequency: 'yearly' as const, priority: 0.3 })),
    // Privacy, terms, cookies and pages made in the admin panel, unless set to stay out of search results
    ...pages.filter((p) => !p.robots.includes('noindex')).map((p) => ({ url: url(`/${p.slug}`), lastModified: p.updatedAt, changeFrequency: 'yearly' as const, priority: 0.3 })),
    ...groups.map((g) => ({ url: url(`/categories/${g.slug}`), changeFrequency: 'weekly' as const, priority: 0.7 })),
    ...groups.flatMap((g) => g.tools.map((t) => ({ url: url(`/tools/${t.slug}`), lastModified: toolUpdated.get(t.slug), changeFrequency: 'monthly' as const, priority: 0.8 }))),
    ...posts.map((a) => ({ url: url(`/blog/${a.slug}`), lastModified: a.publishedAt, changeFrequency: 'monthly' as const, priority: 0.6 })),
  ];
}
