import { describe, expect, it } from 'vitest';
import { imageSize, pageResources, parseAttrs, parseThemeHeader, readMeta, wordpressAssets } from '@/lib/html-meta';

const PAGE = `<!doctype html><html lang="en"><head>
<meta charset="utf-8"><title>Corner Books &amp; Coffee</title>
<!-- <meta name="description" content="commented out"> -->
<meta name="description" content='Independent bookshop in Leeds.'>
<meta name=viewport content="width=device-width, initial-scale=1">
<meta property="og:title" content="Corner Books"><meta property="og:image" content="/img/share.jpg">
<meta name="twitter:card" content="summary_large_image"><meta name="generator" content="WordPress 6.6.2">
<link rel="canonical" href="https://corner.example/"><link rel="icon" href="/favicon.ico">
<link rel="alternate" hreflang="fr" href="/fr/"><link rel="stylesheet" href="/wp-content/themes/bookstore-child/style.css?ver=1">
<link rel="stylesheet" href="https://corner.example/wp-content/plugins/woocommerce/assets/css/shop.css">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"BookStore"},{"@type":["WebSite","Thing"]}]}</script>
<script src="/wp-includes/js/jquery.min.js"></script><script>var x = '<meta name="robots" content="noindex">';</script>
</head><body><h1>Welcome <b>in</b></h1><h2>A</h2><img src="a.png" alt=""><img data-src="/lazy.webp"><video poster="p.jpg"></video><svg><title>Menu icon</title></svg>
<script>var cfg = {"theme":"\\/wp-content\\/themes\\/bookstore\\/x.js"}</script></body></html>`;

describe('HTML meta reader', () => {
  it('parses attributes in every quoting style', () => {
    expect(parseAttrs('<meta name=viewport content="a=b, c" data-x>')).toEqual({ name: 'viewport', content: 'a=b, c', 'data-x': '' });
    expect(parseAttrs(`<a title='it&#39;s' href="/x?a=1&amp;b=2">`)).toEqual({ title: "it's", href: '/x?a=1&b=2' });
  });

  it('reads what an SEO audit needs, ignoring comments and scripts', () => {
    const m = readMeta(PAGE, 'https://corner.example/shop');
    expect(m).toMatchObject({
      title: 'Corner Books & Coffee',
      titleCount: 1,
      lang: 'en',
      charset: 'utf-8',
      description: 'Independent bookshop in Leeds.',
      viewport: 'width=device-width, initial-scale=1',
      canonical: 'https://corner.example/',
      favicon: 'https://corner.example/favicon.ico',
      generator: 'WordPress 6.6.2',
      h1: ['Welcome in'],
      images: 2,
      imagesWithoutAlt: 1,
    });
    expect(m.robots).toBeUndefined();
    expect(m.og).toEqual({ 'og:title': 'Corner Books', 'og:image': '/img/share.jpg' });
    expect(m.twitter['twitter:card']).toBe('summary_large_image');
    expect(m.hreflang).toEqual([{ lang: 'fr', href: 'https://corner.example/fr/' }]);
    expect(m.jsonLdTypes).toEqual(['BookStore', 'WebSite', 'Thing']);
    expect(m.headings.h2).toBe(1);
  });

  it('lists the resources a page loads', () => {
    const r = pageResources(PAGE, 'https://corner.example/shop');
    expect(r).toContainEqual({ url: 'https://corner.example/wp-content/themes/bookstore-child/style.css?ver=1', kind: 'stylesheet' });
    expect(r).toContainEqual({ url: 'https://corner.example/wp-includes/js/jquery.min.js', kind: 'script' });
    expect(r).toContainEqual({ url: 'https://corner.example/lazy.webp', kind: 'image' });
    expect(r).toContainEqual({ url: 'https://corner.example/p.jpg', kind: 'image' });
    expect(r.filter((x) => x.kind === 'image').map((x) => x.url)).toContain('https://corner.example/favicon.ico');
  });

  it('finds WordPress themes, plugins and signals', () => {
    const wp = wordpressAssets(PAGE);
    expect(wp.themes).toEqual(['bookstore-child', 'bookstore']);
    expect(wp.plugins).toEqual(['woocommerce']);
    expect(wp.signals).toEqual(['/wp-content/ paths', '/wp-includes/ paths', 'Generator meta tag']);
    const css = '/*\nTheme Name: Bookstore Child\n Author: Ada\nVersion: 1.2.0\nTemplate: bookstore\n*/\nbody{}';
    expect(parseThemeHeader(css)).toEqual({ 'Theme Name': 'Bookstore Child', Author: 'Ada', Version: '1.2.0', Template: 'bookstore' });
  });

  it('reads image dimensions from file headers', () => {
    const png = new Uint8Array(32);
    png.set([0x89, 0x50, 0x4e, 0x47]);
    new DataView(png.buffer).setUint32(16, 1200);
    new DataView(png.buffer).setUint32(20, 630);
    expect(imageSize(png)).toEqual({ width: 1200, height: 630 });
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x02, 0x76, 0x04, 0xb0, 0, 0, 0, 0]);
    expect(imageSize(jpg)).toEqual({ width: 1200, height: 630 });
    expect(imageSize(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});

describe('server-side SEO checks', () => {
  it('detects CDNs and estimates title width', async () => {
    const { detectFromHeaders, titlePixels } = await import('@/lib/processors/modules/network');
    expect(detectFromHeaders({ server: 'cloudflare', 'cf-ray': 'x' })).toEqual(['Cloudflare']);
    expect(detectFromHeaders({ 'x-vercel-id': '1', 'x-amz-cf-id': '2' })).toEqual(['Amazon CloudFront', 'Vercel']);
    expect(titlePixels('Short title')).toBeLessThan(150);
    expect(titlePixels('A'.repeat(60))).toBeGreaterThan(600);
  });

  it('analyses a real page', { retry: 2, timeout: 30_000 }, async () => {
    const { processors } = await import('@/lib/processors/modules/network');
    const r = await processors['meta-tags-analyzer'].execute({ target: 'https://example.com' });
    expect(r.success).toBe(true);
    expect(r.data!.table.rows.find((row: string[]) => row[0] === 'Title tag')[1]).toMatch(/Improve|Good/);
    expect(r.data!.stats['SEO score']).toMatch(/\/100$/);
  });
});

import { relatedTools } from '@/lib/related';
import { catalog } from '@/prisma/catalog';

describe('related tools', () => {
  const all = catalog.flatMap((c) => c.tools.map((t) => ({ slug: t.slug, name: t.name, shortDesc: t.shortDesc, categorySlug: c.category })));
  const find = (slug: string) => all.find((t) => t.slug === slug)!;
  const names = (slug: string) => relatedTools(find(slug), all).map((t) => t.slug);

  it('puts the reverse converter first and stays on topic', () => {
    expect(names('text-to-hex')[0]).toBe('hex-to-text');
    expect(names('srt-to-vtt')[0]).toBe('vtt-to-srt');
    expect(names('png-to-ico')).toContain('jpg-to-ico');
    expect(names('json-viewer')).toEqual(expect.arrayContaining(['json-beautifier-validator']));
    expect(names('qr-code-generator')[0]).toBe('qr-code-decoder');
  });

  it('gives every tool a few related tools and never itself', () => {
    for (const t of all) {
      const r = relatedTools(t, all);
      expect(r.length, t.slug).toBeGreaterThanOrEqual(2);
      expect(r.map((x) => x.slug)).not.toContain(t.slug);
    }
    // Scores every tool against every other one, which takes a few seconds with 400+ tools
  }, 30000);
});
