import { loadCategories, loadToolsFromDb } from '@/lib/tool-registry';
import { loadPosts } from '@/lib/blog/posts';
import type { SearchItem } from '@/lib/search';

/** Everything the site search can find: published tools, active categories and the guides */
export async function buildSearchItems(): Promise<SearchItem[]> {
  const [tools, categories, posts] = await Promise.all([loadToolsFromDb(), loadCategories(), loadPosts()]);
  const toolSlugs = new Set(tools.map((t) => t.slug));
  return [
    ...tools.map((t) => ({ kind: 'tool' as const, title: t.name, href: `/tools/${t.slug}`, subtitle: t.shortDesc, keywords: t.category })),
    ...categories.map((c) => ({ kind: 'category' as const, title: c.name, href: `/categories/${c.slug}`, subtitle: `${c.toolCount} tools`, keywords: c.description ?? '' })),
    // Guides for unpublished tools are left out; articles are always included
    ...posts.filter((a) => a.kind === 'POST' || toolSlugs.has(a.toolSlug)).map((a) => ({
      kind: 'guide' as const,
      title: a.kind === 'GUIDE' ? `${a.title} guide` : a.title,
      href: `/blog/${a.slug}`,
      subtitle: a.description,
      keywords: a.category,
    })),
  ];
}
