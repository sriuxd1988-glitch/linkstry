import { describe, expect, it } from 'vitest';
import { readMeta } from '@/lib/html-meta';
import { depthPriority, extractLinks, grade, metaChecks, parseRobotsTxt, robotsAllows, scoreChecks, sitemapXml, visibleText, wordCount } from '@/lib/seo-audit';
import { estimateLoadSeconds, renderBlocking, summarisePsi, CONNECTIONS } from '@/lib/page-speed';
import { formatMbps, jitter, mbps, median, nextChunk, pingVerdict, speedVerdict } from '@/lib/speedtest';
import { appendTranscript, applySpokenPunctuation } from '@/lib/speech';
import { processors as seo } from '@/lib/processors/modules/seo';
import { processors as audit } from '@/lib/processors/modules/audit';
import { widgetNames } from '@/components/tools/widgets/names';
import { catalog } from '@/prisma/catalog';
import { aliasSchema, checkDestination, CODE_LENGTH, newCode, proFeatureRequested, ShortenSchema } from '@/lib/short-links';
import { dateTimeStamp, displayTitle, fileNameFor, findAll, newNote, nextMatch, previewOf, replaceAll, searchNotes, sortNotes, textStats, uniqueNames } from '@/lib/notepad';
import { run, fail } from './helpers';

describe('robots.txt parsing', () => {
  const robots = parseRobotsTxt(`# comment
User-agent: Googlebot
User-agent: Bingbot
Disallow: /private/
Allow: /private/public-page

User-agent: *
Disallow: /admin
Crawl-delay: 2

Sitemap: https://example.com/sitemap.xml`);

  it('groups agents and reads sitemaps and crawl delays', () => {
    expect(robots.groups).toHaveLength(2);
    expect(robots.groups[0].agents).toEqual(['Googlebot', 'Bingbot']);
    expect(robots.groups[1].crawlDelay).toBe(2);
    expect(robots.sitemaps).toEqual(['https://example.com/sitemap.xml']);
  });

  it('applies the most specific group and longest rule', () => {
    expect(robotsAllows(robots, 'Googlebot', 'https://example.com/private/x').allowed).toBe(false);
    expect(robotsAllows(robots, 'Googlebot', 'https://example.com/private/public-page').allowed).toBe(true);
    // Googlebot has its own group, so the * rules do not apply to it
    expect(robotsAllows(robots, 'Googlebot', 'https://example.com/admin').allowed).toBe(true);
    expect(robotsAllows(robots, 'OtherBot', 'https://example.com/admin/users').allowed).toBe(false);
    expect(robotsAllows(parseRobotsTxt(''), 'Googlebot', 'https://example.com/a').allowed).toBe(true);
  });
});

describe('Page content and links', () => {
  const html = `<html><head><title>T</title><script>var x = "<a href='/fake'>"</script></head><body>
    <h1>Hello world</h1><p>Some useful words here.</p><style>p{}</style>
    <a href="/about">About</a> <a href="https://www.example.com/blog#top">Blog</a> <a href="/about">Again</a>
    <a href="https://other.org/x" rel="nofollow sponsored">Ad</a> <a href="/file.pdf">PDF</a>
    <a href="mailto:a@b.c">Mail</a> <a href="#section">Jump</a> <a href="javascript:void(0)">JS</a></body></html>`;

  it('extracts internal and external links', () => {
    const links = extractLinks(html, 'https://example.com/');
    expect(links.internal).toEqual(['https://example.com/about', 'https://www.example.com/blog']);
    expect(links.external).toBe(1);
    expect(links.nofollow).toBe(1);
  });

  it('counts visible words only', () => {
    expect(visibleText(html)).not.toContain('var x');
    expect(wordCount(visibleText(html))).toBe(14);
    expect(wordCount('')).toBe(0);
  });
});

describe('SEO scoring', () => {
  it('rates tags and scores them', () => {
    const good = readMeta(
      '<html lang="en"><head><meta charset="utf-8"><title>A good page title about something</title><meta name="description" content="' +
        'x'.repeat(100) +
        '"><meta name="viewport" content="width=device-width"><link rel="canonical" href="https://a.com/"><link rel="icon" href="/f.ico"></head><body><h1>Hi</h1></body></html>',
      'https://a.com/'
    );
    const checks = metaChecks(good, 'https://a.com/');
    expect(checks.find((c) => c.name === 'Title tag')?.status).toBe('pass');
    expect(checks.find((c) => c.name === 'Open Graph (social sharing)')?.status).toBe('fail');
    const bad = metaChecks(readMeta('<html><head><meta name="robots" content="noindex"></head></html>', 'https://a.com/'), 'https://a.com/');
    expect(bad.find((c) => c.name === 'Robots meta')?.status).toBe('fail');
    expect(scoreChecks(checks)).toBeGreaterThan(scoreChecks(bad));
    expect(scoreChecks([{ name: 'x', status: 'pass', detail: '' }, { name: 'y', status: 'warn', detail: '' }, { name: 'z', status: 'info', detail: '' }])).toBe(75);
    expect([grade(95), grade(85), grade(70), grade(55), grade(10)]).toEqual(['A', 'B', 'C', 'D', 'F']);
  });
});

describe('Sitemap XML', () => {
  it('escapes URLs and adds optional fields', () => {
    const xml = sitemapXml([
      { loc: 'https://a.com/?a=1&b=2', lastmod: '2026-01-02', priority: 1 },
      { loc: 'https://a.com/x', changefreq: 'weekly' },
    ]);
    expect(xml).toContain('<loc>https://a.com/?a=1&amp;b=2</loc>');
    expect(xml).toContain('<lastmod>2026-01-02</lastmod>');
    expect(xml).toContain('<priority>1.0</priority>');
    expect(xml).toContain('<changefreq>weekly</changefreq>');
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')).toBe(true);
    expect([0, 1, 2, 5].map(depthPriority)).toEqual([1, 0.8, 0.6, 0.3]);
  });
});

describe('Page speed', () => {
  it('summarises PageSpeed Insights results', () => {
    const s = summarisePsi({
      lighthouseResult: {
        lighthouseVersion: '12.8.0',
        categories: { performance: { score: 0.63 } },
        audits: {
          'largest-contentful-paint': { title: 'LCP', displayValue: '4.1 s', score: 0.3 },
          'cumulative-layout-shift': { title: 'CLS', displayValue: '0.02', score: 1 },
          'render-blocking-insight': { title: 'Render blocking requests', score: 0, metricSavings: { FCP: 900, LCP: 900 }, displayValue: 'Est savings of 900 ms' },
          'image-delivery-insight': { title: 'Improve image delivery', score: 0.5, details: { overallSavingsBytes: 420000 } },
          'uses-http2': { title: 'Passed', score: 1, metricSavings: { LCP: 0 } },
        },
      },
      loadingExperience: { overall_category: 'AVERAGE', metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2600, category: 'AVERAGE' }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 5, category: 'FAST' } } },
    });
    expect(s.score).toBe(63);
    expect(s.metrics.map((m) => m.value)).toEqual(['4.1 s', '0.02']);
    expect(s.field).toEqual([
      { name: 'Largest Contentful Paint (LCP)', value: '2.6 s', rating: 'Needs improvement' },
      { name: 'Cumulative Layout Shift (CLS)', value: '0.05', rating: 'Good' },
    ]);
    expect(s.fieldOverall).toBe('Needs improvement');
    expect(s.opportunities.map((o) => o.title)).toEqual(['Render blocking requests', 'Improve image delivery']);
    expect(summarisePsi({}).score).toBe(0);
  });

  it('counts render-blocking files in the head only', () => {
    const html = `<head><script src="a.js"></script><script src="b.js" defer></script><script src="c.js" async></script><script type="module" src="d.js"></script>
      <link rel="stylesheet" href="a.css"><link rel="stylesheet" href="p.css" media="print"><script>inline()</script></head><body><script src="late.js"></script></body>`;
    expect(renderBlocking(html)).toEqual({ scripts: 1, stylesheets: 1 });
  });

  it('estimates longer loads for heavier pages and slower connections', () => {
    const [fast, mobile, slow] = CONNECTIONS.map((c) => estimateLoadSeconds(2 * 1048576, 40, 300, c));
    expect(fast).toBeLessThan(mobile);
    expect(mobile).toBeLessThan(slow);
    expect(estimateLoadSeconds(4 * 1048576, 40, 300, CONNECTIONS[1])).toBeGreaterThan(mobile);
  });
});

describe('Internet speed test maths', () => {
  it('computes ping statistics and Mbps', () => {
    expect(median([30, 10, 20])).toBe(20);
    expect(median([10, 20, 30, 40])).toBe(25);
    expect(jitter([10, 20, 15])).toBe(7.5);
    expect(mbps(1_250_000, 1000)).toBe(10);
    expect([formatMbps(512.3), formatMbps(42.37), formatMbps(3.456)]).toEqual(['512', '42.4', '3.46']);
  });

  it('grows request sizes on fast connections', () => {
    expect(nextChunk(1e6, 200, 25e6)).toBe(4e6);
    expect(nextChunk(1e6, 600, 25e6)).toBe(2e6);
    expect(nextChunk(1e6, 1500, 25e6)).toBe(1e6);
    expect(nextChunk(20e6, 100, 25e6)).toBe(25e6);
    expect(speedVerdict(150)).toMatch(/^Very fast/);
    expect(speedVerdict(2)).toMatch(/^Slow/);
    expect(pingVerdict(20)).toMatch(/Excellent/);
  });
});

describe('Speech to text', () => {
  it('turns spoken punctuation into symbols', () => {
    expect(applySpokenPunctuation('hello comma how are you question mark new line fine thanks full stop')).toBe('hello, how are you?\nFine thanks.');
    expect(applySpokenPunctuation('first point new paragraph second point period')).toBe('first point\n\nSecond point.');
  });

  it('joins pieces with sensible spacing', () => {
    expect(appendTranscript('', ' hello ')).toBe('Hello');
    expect(appendTranscript('Hello', 'world')).toBe('Hello world');
    expect(appendTranscript('Done.', 'next one')).toBe('Done. Next one');
    expect(appendTranscript('line\n', 'next')).toBe('line\nNext');
    expect(appendTranscript('same', '   ')).toBe('same');
  });
});

describe('Open Graph generator', () => {
  it('writes escaped tags with article extras and checks', async () => {
    const out = await run(seo, 'open-graph-generator', {
      title: 'Tom & Jerry "live"',
      description: 'A short description of the page for people in feeds.',
      url: 'https://example.com/a',
      image: 'http://example.com/i.jpg',
      type: 'article',
      author: 'Jane',
      twitterSite: 'example',
    });
    expect(out.result).toContain('<meta property="og:title" content="Tom &amp; Jerry &quot;live&quot;">');
    expect(out.result).toContain('<meta property="article:author" content="Jane">');
    expect(out.result).toContain('<meta name="twitter:site" content="@example">');
    expect(out.result).not.toContain('og:image:width');
    expect(out.table.rows.find((r: string[]) => r[0] === 'og:image')[1]).toBe('⚠ Not HTTPS');
    expect(out.html).toContain('EXAMPLE.COM');
  });

  it('adds product prices, can leave out X tags, and checks URLs', async () => {
    const out = await run(seo, 'open-graph-generator', { title: 'Bag', type: 'product', price: '24.00', currency: 'eur', twitter: 'none' });
    expect(out.result).toContain('<meta property="product:price:currency" content="EUR">');
    expect(out.result).not.toContain('twitter:');
    expect(await fail(seo, 'open-graph-generator', { title: 'x', url: 'not a url' })).toMatch(/Page URL/);
    expect(await fail(seo, 'open-graph-generator', { title: '' })).toMatch(/title/);
  });
});

describe('Batch 5 wiring', () => {
  it('has a processor or widget for every new tool', () => {
    const tools = catalog.flatMap((g) => g.tools);
    for (const slug of ['website-seo-score', 'page-speed-test', 'xml-sitemap-generator', 'is-it-down']) {
      expect(audit[slug], slug).toBeDefined();
      expect(tools.find((t) => t.slug === slug)).toMatchObject({ mode: 'SERVER', processorConfig: { module: 'audit' } });
    }
    for (const w of ['speed-test', 'speech-to-text']) expect(widgetNames).toContain(w);
  });

  it('rejects private addresses before fetching anything', async () => {
    expect(await fail(audit, 'website-seo-score', { target: 'http://127.0.0.1/' })).toMatch(/private|reserved|Local/i);
    expect(await fail(audit, 'xml-sitemap-generator', { target: 'http://localhost:3000' })).toMatch(/Local/i);
  });
});

describe('URL shortener rules', () => {
  it('accepts normal links and adds https://', () => {
    const r = checkDestination('example.com/a b?x=1', 'alltools.example');
    expect(r.ok && r.url.toString()).toBe('https://example.com/a%20b?x=1');
    expect(checkDestination('http://sub.site.org', 'alltools.example').ok).toBe(true);
    // Brand links are fine; generic shorteners and our own links are not
    expect(checkDestination('https://youtu.be/abc', 'alltools.example').ok).toBe(true);
    expect(checkDestination('https://bit.ly/xyz', 'alltools.example')).toMatchObject({ ok: false, error: expect.stringMatching(/already short/) });
    expect(checkDestination('https://www.alltools.example/s/abc', 'alltools.example')).toMatchObject({ ok: false });
  });

  it('rejects other schemes, credentials and bare words', () => {
    expect(checkDestination('javascript:alert(1)', 'a.b').ok).toBe(false);
    expect(checkDestination('ftp://files.example.com', 'a.b').ok).toBe(false);
    expect(checkDestination('https://user:pass@example.com', 'a.b').ok).toBe(false);
    expect(checkDestination('localhost', 'a.b').ok).toBe(false);
    expect(checkDestination('http://', 'a.b').ok).toBe(false);
  });

  it('validates aliases', () => {
    expect(aliasSchema.parse('  Summer-Sale_2026 ')).toBe('summer-sale_2026');
    expect(aliasSchema.safeParse('ab').success).toBe(false);
    expect(aliasSchema.safeParse('-start').success).toBe(false);
    expect(aliasSchema.safeParse('has space').success).toBe(false);
    expect(aliasSchema.safeParse('admin').success).toBe(false);
    expect(ShortenSchema.parse({ url: 'x.com', alias: '' }).alias).toBe('');
  });

  it('makes random codes without look-alike characters', () => {
    const codes = Array.from({ length: 200 }, () => newCode());
    for (const c of codes) expect(c).toMatch(new RegExp(`^[a-km-zA-HJ-NP-Z2-9]{${CODE_LENGTH}}$`));
    expect(new Set(codes).size).toBe(200);
  });

  it('refuses locked Pro options', () => {
    expect(proFeatureRequested({ url: 'x' })).toBeNull();
    expect(proFeatureRequested({ url: 'x', password: '', expiresAt: null })).toBeNull();
    expect(proFeatureRequested({ password: 'secret' })).toBe('Password protection');
    expect(proFeatureRequested({ expiresAt: '2030-01-01' })).toBe('Expiration date');
    expect(proFeatureRequested({ domain: 'go.brand.com' })).toBe('Custom domain');
  });
});

describe('Online notepad', () => {
  const a = { ...newNote(1000, 'Shopping\nmilk and eggs'), title: '' };
  const b = { ...newNote(2000, 'zebra facts'), title: 'Animals', updated: 500 };
  const c = { ...newNote(3000, ''), title: '' };

  it('titles, previews, searches and sorts notes', () => {
    expect(displayTitle(a)).toBe('Shopping');
    expect(previewOf(a)).toBe('milk and eggs');
    expect(displayTitle(b)).toBe('Animals');
    expect(previewOf(b)).toBe('zebra facts');
    expect(displayTitle(c)).toBe('Untitled note');
    expect(searchNotes([a, b, c], 'EGGS milk').map(displayTitle)).toEqual(['Shopping']);
    expect(searchNotes([a, b, c], 'animals')).toEqual([b]);
    expect(sortNotes([a, b, c], 'updated').map((n) => n.updated)).toEqual([3000, 1000, 500]);
    expect(sortNotes([a, b, c], 'title').map(displayTitle)).toEqual(['Animals', 'Shopping', 'Untitled note']);
  });

  it('reports words, characters and the cursor position', () => {
    const s = textStats('one two\nthree 👍', 11);
    expect(s).toMatchObject({ words: 4, characters: 15, lines: 2, line: 2, column: 4 });
    expect(textStats('').words).toBe(0);
    expect(textStats('', 0)).toMatchObject({ lines: 1, line: 1, column: 1 });
  });

  it('finds and replaces with case and whole-word options', () => {
    const text = 'Cat cat concat CAT. café cat';
    expect(findAll(text, 'cat', { matchCase: false, wholeWord: false })).toEqual([0, 4, 11, 15, 25]);
    expect(findAll(text, 'cat', { matchCase: true, wholeWord: true })).toEqual([4, 25]);
    expect(findAll('a.b a+b', '.', { matchCase: false, wholeWord: false })).toEqual([1]);
    expect(replaceAll(text, 'cat', 'dog', { matchCase: false, wholeWord: true })).toEqual({ text: 'dog dog concat dog. café dog', count: 4 });
    expect(replaceAll('x', 'x', '$&$1', { matchCase: true, wholeWord: false }).text).toBe('$&$1');
    expect(findAll(text, '', { matchCase: false, wholeWord: false })).toEqual([]);
  });

  it('moves between matches and wraps around', () => {
    expect(nextMatch([2, 10, 20], 11)).toBe(2);
    expect(nextMatch([2, 10, 20], 21)).toBe(0);
    expect(nextMatch([2, 10, 20], 10, true)).toBe(0);
    expect(nextMatch([2, 10, 20], 1, true)).toBe(2);
    expect(nextMatch([], 0)).toBe(-1);
  });

  it('makes safe, unique file names and date stamps', () => {
    expect(fileNameFor({ title: 'Plan: Q3/Q4 <draft>?', content: '' })).toBe('Plan Q3 Q4 draft.txt');
    expect(fileNameFor({ title: '', content: '' })).toBe('Untitled note.txt');
    expect(uniqueNames(['a.txt', 'A.txt', 'b.txt', 'a.txt'])).toEqual(['a.txt', 'A (2).txt', 'b.txt', 'a (3).txt']);
    expect(dateTimeStamp(new Date(2026, 9, 22, 9, 5), 'en-GB')).toBe('09:05 22/10/2026');
  });
});
