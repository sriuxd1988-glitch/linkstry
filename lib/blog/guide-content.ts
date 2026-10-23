import { catalog } from '@/prisma/catalog';
import type { ToolGuide } from '@/types/tool';
import { ARTICLES, type Article } from './articles';

/**
 * Tool-specific material for a blog guide, taken from the tool catalog
 * (the same how-it-works steps, tips, examples and FAQs the tool page uses).
 * Server-only: the catalog is not shipped to the browser.
 */
export interface GuideContent {
  toolName: string;
  longDesc?: string;
  runsOn: 'browser' | 'server' | 'widget';
  guide?: ToolGuide;
  faqs: { q: string; a: string }[];
}

const TOOLS = new Map(catalog.flatMap((g) => g.tools).map((t) => [t.slug, t]));

export function guideContent(article: Article): GuideContent {
  const tool = TOOLS.get(article.toolSlug);
  const config = (tool?.processorConfig ?? {}) as Record<string, unknown>;
  return {
    toolName: tool?.name ?? article.title,
    longDesc: tool?.longDesc,
    runsOn: config.widget ? 'widget' : tool?.mode === 'SERVER' ? 'server' : 'browser',
    guide: tool?.guide,
    faqs: tool?.faqs ?? [],
  };
}

/** Words in a guide, for an honest reading time (about 230 words a minute) */
export function readingMinutes(article: Article, content: GuideContent): number {
  const g = content.guide;
  const text = [
    article.description,
    content.longDesc,
    ...(g?.howItWorks ?? []),
    ...(g?.requirements ?? []),
    ...(g?.tips ?? []),
    ...(g?.limitations ?? []),
    g?.privacy,
    ...content.faqs.flatMap((f) => [f.q, f.a]),
  ]
    .filter(Boolean)
    .join(' ');
  // The shared sections of every guide add roughly 430 words
  const words = text.split(/\s+/).filter(Boolean).length + 430;
  return Math.max(2, Math.round(words / 230));
}

/** Previous and next guide in the listing order, wrapping around */
export function neighbours(article: Article) {
  const i = ARTICLES.findIndex((a) => a.slug === article.slug);
  return { prev: ARTICLES[(i - 1 + ARTICLES.length) % ARTICLES.length], next: ARTICLES[(i + 1) % ARTICLES.length] };
}

/** Other guides from the same category */
export const relatedArticles = (article: Article, count = 4) => ARTICLES.filter((a) => a.category === article.category && a.slug !== article.slug).slice(0, count);
