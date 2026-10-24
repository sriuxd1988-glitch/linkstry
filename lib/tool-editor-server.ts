import 'server-only';
import { prisma } from '@/lib/prisma';
import { EMPTY_SEO, editorGuide, type EditorSeo, type RobotsOption, type ToolEdit } from '@/lib/tool-editor';
import { keywordsFor, seoDescription, seoTitle } from '@/lib/seo-keywords';

export interface ToolEditorMeta {
  id: string;
  slug: string;
  mode: string;
  editedFields: string[];
  /** Parts of the guide that are tied to the tool's code and stay read-only */
  formulaCount: number;
  exampleCount: number;
  updatedAt: string;
  /** What search engines get when the SEO tab is left empty (lib/seo-keywords.ts) */
  suggested: { title: string; description: string; keywords: string[] };
}

/** A tool as the admin editor sees it, or null when it doesn't exist */
export async function loadToolForEditor(id: string): Promise<{ edit: ToolEdit; meta: ToolEditorMeta } | null> {
  const tool = await prisma.tool.findUnique({ where: { id }, include: { faqs: { orderBy: { sortOrder: 'asc' } }, seo: true, category: { select: { slug: true } } } });
  if (!tool) return null;
  const guide = (tool.guide ?? {}) as Record<string, unknown>;
  const seo: EditorSeo = tool.seo
    ? {
        title: tool.seo.title ?? '',
        description: tool.seo.description ?? '',
        canonical: tool.seo.canonical ?? '',
        robots: ((tool.seo.robots ?? 'index, follow') in { 'index, follow': 1, 'noindex, follow': 1, 'noindex, nofollow': 1 } ? tool.seo.robots : 'index, follow') as RobotsOption,
        ogTitle: tool.seo.ogTitle ?? '',
        ogDescription: tool.seo.ogDescription ?? '',
      }
    : EMPTY_SEO;
  return {
    edit: {
      name: tool.name,
      shortDesc: tool.shortDesc,
      longDesc: tool.longDesc ?? '',
      categoryId: tool.categoryId,
      status: tool.status,
      featured: tool.featured,
      sortOrder: tool.sortOrder,
      access: tool.access,
      guide: editorGuide(guide),
      faqs: tool.faqs.map((f) => ({ question: f.question, answer: f.answer, hidden: f.status === 'HIDDEN' })),
      seo,
    },
    meta: {
      id: tool.id,
      slug: tool.slug,
      mode: tool.mode,
      editedFields: tool.editedFields,
      formulaCount: Array.isArray(guide.formula) ? guide.formula.length : 0,
      exampleCount: Array.isArray(guide.examples) ? guide.examples.length : 0,
      updatedAt: tool.updatedAt.toISOString(),
      suggested: (() => {
        const input = { slug: tool.slug, name: tool.name, shortDesc: tool.shortDesc, categorySlug: tool.category.slug, mode: tool.mode, processorConfig: (tool.processorConfig ?? {}) as Record<string, unknown> };
        const k = keywordsFor(input);
        return { title: seoTitle(input), description: seoDescription(input), keywords: [k.primary, ...k.secondary] };
      })(),
    },
  };
}

/** Finds a tool's original catalog entry (prisma/catalog), with its category and position, for "Restore" */
export async function catalogEntry(slug: string) {
  const { catalog } = await import('@/prisma/catalog');
  for (const group of catalog) {
    const index = group.tools.findIndex((t) => t.slug === slug);
    if (index >= 0) return { tool: group.tools[index], categorySlug: group.category, sortOrder: 10 + index };
  }
  return null;
}
