import { describe, expect, it } from 'vitest';
import { ARTICLES, BLOG_CATEGORIES, articleSlug, getArticle } from '@/lib/blog/articles';
import { isConversionGuide, isSecurityGuide } from '@/components/blog/ArticleBody';
import { catalog } from '@/prisma/catalog';

describe('blog guides', () => {
  const toolSlugs = new Set(catalog.flatMap((g) => g.tools.map((t) => t.slug)));

  it('has one guide per tool, each with a unique URL', () => {
    expect(ARTICLES).toHaveLength(385);
    expect(new Set(ARTICLES.map((a) => a.slug)).size).toBe(ARTICLES.length);
    for (const a of ARTICLES) expect(toolSlugs.has(a.toolSlug), `${a.title} -> ${a.toolSlug}`).toBe(true);
    expect(new Set(ARTICLES.map((a) => a.toolSlug)).size).toBe(toolSlugs.size);
  });

  it('builds slugs and categories like the original guide pages', () => {
    expect(articleSlug('Base64 Encode/Decode')).toBe('base64-encode-decode');
    expect(articleSlug('Paste & Share Text')).toBe('paste-share-text');
    expect(getArticle('robots-txt-generator')?.title).toBe('Robots.txt Generator');
    expect(BLOG_CATEGORIES[0]).toBe('All Tools');
    expect(BLOG_CATEGORIES).toHaveLength(13);
  });

  it('picks the right tip for each kind of guide', () => {
    expect(isSecurityGuide('SSL Checker')).toBe(true);
    expect(isConversionGuide('JSON To CSV')).toBe(true);
    expect(isSecurityGuide('Dice Roller') || isConversionGuide('Dice Roller')).toBe(false);
  });
});

describe('guide content', () => {
  it('gives every guide tool-specific sections, with matching table of contents ids', async () => {
    const { guideContent, readingMinutes, neighbours, relatedArticles } = await import('@/lib/blog/guide-content');
    const { buildSections } = await import('@/components/blog/ArticleBody');
    for (const a of ARTICLES) {
      const content = guideContent(a);
      const sections = buildSections(a, content);
      const ids = sections.map((s) => s.id);
      expect(new Set(ids).size, a.slug).toBe(ids.length);
      // Every tool has a catalog guide, so these sections always appear
      expect(ids, a.slug).toEqual(expect.arrayContaining(['what-you-need', 'how-it-works', 'faq']));
      expect(content.faqs.length, a.slug).toBeGreaterThan(0);
      const minutes = readingMinutes(a, content);
      expect(minutes).toBeGreaterThanOrEqual(2);
      expect(minutes).toBeLessThan(15);
      // Example deep links point at examples that exist
      const examples = content.guide?.examples ?? [];
      expect(ids.includes('examples'), a.slug).toBe(examples.length > 0);
    }
    const first = ARTICLES[0];
    expect(neighbours(first).prev.slug).toBe(ARTICLES.at(-1)!.slug);
    expect(relatedArticles(first).every((r) => r.category === first.category && r.slug !== first.slug)).toBe(true);
  });
});
