import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { BUILT_IN_POSTS, type BlogIcon, type BlogPostView } from './articles';

export const BLOG_TAG = 'blog';

type Row = Awaited<ReturnType<typeof prisma.blogPost.findMany>>[number];

export const toView = (p: Row): BlogPostView => ({
  id: p.id,
  slug: p.slug,
  kind: p.kind,
  title: p.title,
  description: p.description,
  category: p.category,
  image: p.image,
  icon: p.icon as BlogIcon,
  toolSlug: p.toolSlug ?? '',
  intro: p.intro,
  body: p.body,
  seoTitle: p.seoTitle,
  seoDescription: p.seoDescription,
  publishedAt: p.publishedAt.toISOString(),
});

/** Articles first (newest first), then the tool guides in catalog order */
export const sortPosts = (posts: BlogPostView[], order: Map<string, number>) =>
  [...posts].sort((a, b) => (a.kind !== b.kind ? (a.kind === 'POST' ? -1 : 1) : a.kind === 'POST' ? b.publishedAt.localeCompare(a.publishedAt) : (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0)));

const cachedPosts = unstable_cache(
  async () => {
    // Scheduled articles stay hidden until their publish date
    const rows = await prisma.blogPost.findMany({ where: { status: 'PUBLISHED', publishedAt: { lte: new Date() } } });
    // Not seeded yet: throw, so the empty result isn't cached and the built-in guides show meanwhile
    if (!rows.length) throw new Error('No blog posts in the database yet');
    return sortPosts(rows.map(toView), new Map(rows.map((r) => [r.id, r.sortOrder])));
  },
  ['blog-posts'],
  { tags: [BLOG_TAG], revalidate: 3600 },
);

/** Every published blog post. Falls back to the built-in guides when the database can't be read or isn't seeded. */
export async function loadPosts(): Promise<BlogPostView[]> {
  try {
    return await cachedPosts();
  } catch (err) {
    console.error('Blog posts unavailable, using the built-in guides:', err instanceof Error ? err.message : err);
    return BUILT_IN_POSTS;
  }
}

export const getPost = async (slug: string) => (await loadPosts()).find((p) => p.slug === slug);

/** The published guide for a tool, if there is one */
export const guideForTool = async (toolSlug: string) => (await loadPosts()).find((p) => p.kind === 'GUIDE' && p.toolSlug === toolSlug);

/** Previous and next post in the listing order, wrapping around */
export function neighbours(posts: BlogPostView[], post: BlogPostView) {
  const i = posts.findIndex((p) => p.slug === post.slug);
  return { prev: posts[(i - 1 + posts.length) % posts.length], next: posts[(i + 1) % posts.length] };
}

/** Other posts from the same category */
export const relatedPosts = (posts: BlogPostView[], post: BlogPostView, count = 4) => posts.filter((p) => p.category === post.category && p.slug !== post.slug).slice(0, count);
