import 'server-only';
import { unstable_cache } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { DEFAULT_PAGES } from '@/lib/pages-defaults';

export const PAGES_TAG = 'pages';

export interface PageView {
  slug: string;
  title: string;
  summary: string;
  content: string;
  seoTitle: string | null;
  robots: string;
  updatedAt: string;
}

/** Thrown instead of returning nothing, so an empty result (e.g. before the seed has run) is never cached */
class NothingYet extends Error {}

const cachedPages = unstable_cache(
  async (): Promise<PageView[]> => {
    const rows = await prisma.page.findMany({ where: { status: 'PUBLISHED' } });
    if (!rows.length) throw new NothingYet();
    return rows.map((p) => ({
      slug: p.slug,
      title: p.title,
      summary: p.seoDesc ?? '',
      content: p.content,
      seoTitle: p.seoTitle,
      robots: p.seoRobots ?? 'index, follow',
      updatedAt: p.updatedAt.toISOString(),
    }));
  },
  ['site-pages'],
  { tags: [PAGES_TAG], revalidate: 3600 },
);

/** Published pages (privacy, terms, cookies and custom ones). Falls back to the built-in text without a database. */
export async function loadPages(): Promise<PageView[]> {
  try {
    return await cachedPages();
  } catch (err) {
    if (err instanceof NothingYet) return [];
    console.error('Pages unavailable, using the built-in text:', err instanceof Error ? err.message : err);
    return DEFAULT_PAGES.map((p) => ({ slug: p.slug, title: p.title, summary: p.summary, content: p.content, seoTitle: null, robots: 'index, follow', updatedAt: '2026-10-24T00:00:00.000Z' }));
  }
}

export const getPage = async (slug: string) => (await loadPages()).find((p) => p.slug === slug);
