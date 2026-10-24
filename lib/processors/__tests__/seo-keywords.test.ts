import { describe, expect, it } from 'vitest';
import { catalog } from '@/prisma/catalog';
import { ALIASES, TITLE_MAX, applicationCategory, clip, keywordsFor, seoDescription, seoTitle, toolGroup } from '@/lib/seo-keywords';
import { CATEGORY_SEO, LIST_SEO, fill } from '@/lib/seo-pages';
import { auditPage, seoScore } from '@/lib/seo-checker';

const tools = catalog.flatMap((g) => g.tools.map((t) => ({ slug: t.slug, name: t.name, shortDesc: t.shortDesc, categorySlug: g.category, mode: t.mode, processorConfig: t.processorConfig })));
const find = (slug: string) => tools.find((t) => t.slug === slug)!;

describe('tool search titles and descriptions', () => {
  it('fits every title in the space Google shows, with no duplicates', () => {
    const titles = tools.map(seoTitle);
    for (const [i, t] of titles.entries()) {
      expect(t.length, tools[i].slug).toBeLessThanOrEqual(TITLE_MAX);
      expect(t.toLowerCase(), tools[i].slug).toContain(tools[i].name.toLowerCase());
    }
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('writes full-length descriptions that include what the tool does', () => {
    for (const t of tools) {
      const d = seoDescription(t);
      expect(d.length, t.slug).toBeLessThanOrEqual(160);
      expect(d.length, t.slug).toBeGreaterThanOrEqual(100);
    }
    expect(tools.filter((t) => seoDescription(t).length < 120).length).toBeLessThan(5);
  });

  it('uses the right selling point for each kind of tool', () => {
    expect(seoTitle(find('home-loan-emi-calculator'))).toBe('Home Loan EMI Calculator – Free & Instant (India)');
    expect(seoTitle(find('image-compressor'))).toBe('Image Compressor – Free, No Upload Needed');
    expect(seoTitle(find('merge-pdf'))).toBe('Merge PDF – Free, Private, No Upload');
    expect(seoDescription(find('merge-pdf'))).toContain('never uploaded');
    // Server tools never claim to run in the browser
    expect(seoDescription(find('dns-lookup'))).not.toMatch(/browser/);
    expect(toolGroup(find('sip-calculator'))).toBe('money');
    expect(toolGroup(find('bmi-calculator'))).toBe('calc');
  });

  it('only lists aliases for real tools, and puts them in the keywords', () => {
    for (const slug of Object.keys(ALIASES)) expect(tools.some((t) => t.slug === slug), slug).toBe(true);
    expect(keywordsFor(find('home-loan-emi-calculator'))).toEqual({
      primary: 'home loan emi calculator',
      secondary: ['housing loan emi calculator', 'home loan calculator', 'mortgage calculator india', 'home loan emi calculator india'],
    });
    expect(seoDescription(find('sip-calculator'))).toContain('Also called mutual fund SIP calculator');
  });

  it('picks a schema.org category', () => {
    expect(applicationCategory(find('sip-calculator'))).toBe('FinanceApplication');
    expect(applicationCategory(find('bmi-calculator'))).toBe('HealthApplication');
    expect(applicationCategory(find('json-beautifier-validator'))).toBe('DeveloperApplication');
    expect(applicationCategory(find('image-compressor'))).toBe('MultimediaApplication');
  });

  it('never doubles the punctuation at the end of a sentence', () => {
    // "?." or "!.", or a full stop added after one (an ellipsis inside the tool's text is fine)
    for (const t of tools) expect(seoDescription(t), t.slug).not.toMatch(/[!?]\.|[^.]\.\.\s/);
  });

  it('shortens at a word boundary', () => {
    expect(clip('one two three four', 12)).toBe('one two…');
    expect(clip('short', 10)).toBe('short');
  });
});

describe('category and list pages', () => {
  it('has a title and description for every category, within limits', () => {
    for (const g of catalog) expect(CATEGORY_SEO[g.category], g.category).toBeDefined();
    for (const seo of [...Object.values(CATEGORY_SEO), ...Object.values(LIST_SEO)]) {
      expect(seo.title.length + ' | AllTools'.length, seo.title).toBeLessThanOrEqual(60);
      expect(fill(seo.description, 225).length, seo.title).toBeLessThanOrEqual(160);
      expect(fill(seo.description, 225).length, seo.title).toBeGreaterThanOrEqual(120);
    }
  });
});

describe('SEO checker', () => {
  it('flags long titles, short descriptions and missing keywords', () => {
    expect(auditPage({ fullTitle: 'BMI Calculator – Free, With Formula & Steps | AllTools', description: 'x'.repeat(130), keyword: 'bmi calculator' })).toEqual([]);
    const issues = auditPage({ fullTitle: 'A very long title that goes on and on well past the sixty characters | AllTools', description: 'Too short.', keyword: 'emi calculator' });
    expect(issues.map((i) => i.level)).toEqual(['error', 'warn', 'warn', 'warn']);
    expect(auditPage({ fullTitle: 'Fine title for a page | Site', description: 'x'.repeat(130), robots: 'noindex, follow' })[0].text).toBe('Hidden from search results');
  });

  it('scores the share of pages without problems', () => {
    expect(seoScore([[], []])).toBe(100);
    expect(seoScore([[], [{ level: 'warn', text: '' }]])).toBe(75);
    expect(seoScore([[{ level: 'error', text: '' }]])).toBe(0);
  });
});
