import { loadCategories, loadToolsFromDb } from '@/lib/tool-registry';
import { ARTICLES } from '@/lib/blog/articles';
import type { SearchItem } from '@/lib/search';

/** Everything the site search can find: published tools, active categories and the guides */
export async function buildSearchItems(): Promise<SearchItem[]> {
  const [tools, categories] = await Promise.all([loadToolsFromDb(), loadCategories()]);
  const toolSlugs = new Set(tools.map((t) => t.slug));
  return [
    ...tools.map((t) => ({ kind: 'tool' as const, title: t.name, href: `/tools/${t.slug}`, subtitle: t.shortDesc, keywords: t.category })),
    ...categories.map((c) => ({ kind: 'category' as const, title: c.name, href: `/categories/${c.slug}`, subtitle: `${c.toolCount} tools`, keywords: c.description ?? '' })),
    // Guides for unpublished tools are left out
    ...ARTICLES.filter((a) => toolSlugs.has(a.toolSlug)).map((a) => ({
      kind: 'guide' as const,
      title: `${a.title} guide`,
      href: `/blog/${a.slug}`,
      subtitle: a.description,
      keywords: a.category,
    })),
  ];
}
