import { describe, expect, it } from 'vitest';
import { markdownHeadings, markdownText, readingTime, renderMarkdown, safeHref } from '@/lib/markdown';
import { BlogPostSchema, GUIDE_SEEDED_FIELDS, PageSchema, changedOf, toSlug } from '@/lib/content-editor';
import { BUILT_IN_POSTS, coverUrl, type BlogPostView } from '@/lib/blog/articles';
import { sortPosts } from '@/lib/blog/posts';
import { DEFAULT_PAGES, RESERVED_SLUGS } from '@/lib/pages-defaults';

describe('markdown', () => {
  it('renders the usual formatting with heading anchors', () => {
    const html = renderMarkdown('## What it does\n\nSome **bold**, _italic_ and `code`.\n\n- one\n- two');
    expect(html).toContain('<h2 id="what-it-does">What it does</h2>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<li>one</li>');
  });

  it('shows typed HTML as text instead of running it', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\nText <b onclick="x()">bold</b>');
    expect(html).not.toMatch(/<script|<img src=x|<b onclick/);
    expect(html).toContain('&lt;script&gt;');
  });

  it('keeps safe links and drops dangerous ones', () => {
    expect(renderMarkdown('[a](javascript:alert(1))')).not.toContain('href');
    expect(renderMarkdown('[a](data:text/html,x)')).not.toContain('href');
    expect(renderMarkdown('[a](//evil.example)')).not.toContain('href');
    expect(renderMarkdown('[a](/tools)')).toContain('<a href="/tools">a</a>');
    expect(renderMarkdown('[a](https://x.com)')).toContain('target="_blank" rel="noopener noreferrer"');
    expect(renderMarkdown('![x](javascript:alert(1))')).not.toContain('<img');
    expect(safeHref('mailto:a@b.co')).toBe('mailto:a@b.co');
  });

  it('lists headings and counts words', () => {
    expect(markdownHeadings('## One\n\ntext\n\n### Sub\n\n## Two **bold**')).toEqual([
      { id: 'one', title: 'One' },
      { id: 'two-bold', title: 'Two bold' },
    ]);
    expect(markdownText('## Hi\n\nA [link](/x) and **bold**.')).toBe('Hi A link and bold.');
    expect(readingTime('word '.repeat(460))).toBe(2);
  });
});

const post = {
  title: 'My first post',
  slug: 'my-first-post',
  description: 'About it',
  category: 'News',
  image: 'photo-1518770660439-4636190af475',
  icon: 'sparkles' as const,
  intro: '',
  body: '## Hello',
  status: 'PUBLISHED' as const,
  publishedAt: '2026-10-24T05:00:00.000Z',
  seoTitle: '',
  seoDescription: '',
};

describe('blog posts', () => {
  it('makes clean addresses', () => {
    expect(toSlug('My First Post! (2026)')).toBe('my-first-post-2026');
    expect(toSlug('Café & crème')).toBe('cafe-creme');
  });

  it('validates posts', () => {
    expect(BlogPostSchema.safeParse(post).success).toBe(true);
    expect(BlogPostSchema.safeParse({ ...post, slug: 'Bad Slug' }).success).toBe(false);
    expect(BlogPostSchema.safeParse({ ...post, image: 'https://evil.example/x.png' }).success).toBe(false);
    expect(BlogPostSchema.safeParse({ ...post, image: 'media:cmabcdefghij12' }).success).toBe(true);
    expect(BlogPostSchema.safeParse({ ...post, icon: 'rocket' }).success).toBe(false);
  });

  it('builds cover addresses for photos and uploads', () => {
    expect(coverUrl('photo-1', 400)).toBe('https://images.unsplash.com/photo-1?auto=format&fit=crop&w=400&q=80');
    expect(coverUrl('media:abc123def456')).toBe('/media/abc123def456');
  });

  it('remembers which guide fields an admin changed', () => {
    expect(changedOf(GUIDE_SEEDED_FIELDS, post, { ...post, title: 'New', body: 'changed' })).toEqual(['title']);
  });

  it('lists articles newest first, then guides in catalog order', () => {
    const guides = BUILT_IN_POSTS.slice(0, 3);
    const a: BlogPostView = { ...guides[0], id: 'a', slug: 'a', kind: 'POST', publishedAt: '2026-10-01T00:00:00.000Z' };
    const b: BlogPostView = { ...guides[0], id: 'b', slug: 'b', kind: 'POST', publishedAt: '2026-10-20T00:00:00.000Z' };
    const order = new Map(guides.map((g, i) => [g.id, 3 - i]));
    expect(sortPosts([guides[0], a, guides[1], b, guides[2]], order).map((p) => p.slug)).toEqual(['b', 'a', guides[2].slug, guides[1].slug, guides[0].slug]);
  });
});

describe('pages', () => {
  it('blocks addresses the site already uses', () => {
    const page = { title: 'Refunds', slug: 'refund-policy', summary: '', content: 'Text', status: 'PUBLISHED' as const, seoTitle: '', robots: 'index, follow' as const };
    expect(PageSchema.safeParse(page).success).toBe(true);
    for (const slug of ['tools', 'admin', 'blog', 'pricing', 'api']) expect(PageSchema.safeParse({ ...page, slug }).success, slug).toBe(false);
  });

  it('ships privacy, terms and cookies, none of them reserved', () => {
    expect(DEFAULT_PAGES.map((p) => p.slug)).toEqual(['privacy', 'terms', 'cookies']);
    for (const p of DEFAULT_PAGES) expect(RESERVED_SLUGS.includes(p.slug)).toBe(false);
    // No raw HTML that the safe renderer would show as text
    for (const p of DEFAULT_PAGES) expect(renderMarkdown(p.content)).not.toContain('&lt;');
  });
});
