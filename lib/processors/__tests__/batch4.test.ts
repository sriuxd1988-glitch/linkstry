import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { addPageNumbers, imagesToPdf, mergePdfs, openPdf, parsePageRanges, removePages, reorderPdf, rotatePdf, splitPdf, watermarkPdf } from '@/lib/pdf';
import { smallText } from '@/lib/small-text';
import { identitiesToCsv, LOCALES, makeIdentity, type Country } from '@/lib/fake-identity';
import { citationHtml, citationText, formatCitation, fromCrossref, inTextCitation, parseDoi, type Source } from '@/lib/citation';
import { cleanInvisible, findInvisible } from '@/lib/invisible';
import { codePoints, EMOJIS, searchEmoji } from '@/lib/emoji-data';
import { htmlToMarkdown, type MdNode } from '@/lib/html-to-markdown';
import { formatTime, gifSize, planFrames } from '@/lib/video-gif';
import { reverseSearchLinks, validateImageUrl } from '@/lib/reverse-image';
import { fitFontSize, wrapLines } from '@/lib/text-wrap';
import { faviconHtml, processors as image, webManifest } from '@/lib/processors/modules/image';
import { processors as fun } from '@/lib/processors/modules/fun';
import { catalog } from '@/prisma/catalog';
import { run, fail } from './helpers';

const report = new Uint8Array(readFileSync('public/samples/sample-report.pdf'));
const invoice = new Uint8Array(readFileSync('public/samples/sample-invoice.pdf'));
const pages = async (b: Uint8Array) => (await PDFDocument.load(b)).getPageCount();

describe('PDF tools', () => {
  it('parses page ranges', () => {
    expect(parsePageRanges('1-3, 5, 8-', 10)).toEqual([0, 1, 2, 4, 7, 8, 9]);
    expect(parsePageRanges('3-1', 5)).toEqual([2, 1, 0]);
    expect(parsePageRanges('-2, 2', 5)).toEqual([0, 1]);
    expect(() => parsePageRanges('7', 5)).toThrow('has 5 pages');
    expect(() => parsePageRanges('a-b', 5)).toThrow('not a page or range');
  });

  it('merges, splits and extracts', async () => {
    expect(await pages(await mergePdfs([report, invoice]))).toBe(7);
    await expect(mergePdfs([report])).rejects.toThrow('at least two');
    const each = await splitPdf(invoice, 'each');
    expect(each.map((f) => f.name)).toEqual(['pages-1.pdf', 'pages-2.pdf']);
    const every = await splitPdf(report, 'every', { every: 2 });
    expect(every.map((f) => f.pages)).toEqual(['1-2', '3-4', '5']);
    const ranges = await splitPdf(report, 'ranges', { ranges: '1-2, 4-5' });
    expect(await Promise.all(ranges.map((r) => pages(r.bytes)))).toEqual([2, 2]);
    const extract = await splitPdf(report, 'extract', { ranges: '5, 1' });
    expect(extract).toHaveLength(1);
    expect(await pages(extract[0].bytes)).toBe(2);
  });

  it('rotates, removes and reorders pages', async () => {
    const rotated = await PDFDocument.load(await rotatePdf(report, 90, [0]));
    expect(rotated.getPage(0).getRotation().angle).toBe(90);
    expect(rotated.getPage(1).getRotation().angle).toBe(0);
    expect(await pages(await removePages(report, [0, 4]))).toBe(3);
    await expect(removePages(invoice, [0, 1])).rejects.toThrow('every page');
    const reordered = await PDFDocument.load(await reorderPdf(report, [4, 0], { 0: 180 }));
    expect(reordered.getPageCount()).toBe(2);
    expect(reordered.getPage(1).getRotation().angle).toBe(180);
  });

  it('adds page numbers and watermarks without changing the page count', async () => {
    const numbered = await addPageNumbers(report, { position: 'bottom-center', format: 'Page {n} of {total}', start: 1, size: 10, skipFirst: true });
    expect(await pages(numbered)).toBe(5);
    expect(numbered.length).toBeGreaterThan(report.length);
    const marked = await watermarkPdf(invoice, { text: 'DRAFT', size: 72, opacity: 0.2, color: '#ff0000', angle: 45 });
    expect(await pages(marked)).toBe(2);
    await expect(watermarkPdf(invoice, { text: ' ', size: 10, opacity: 1, color: '#000000', angle: 0 })).rejects.toThrow('watermark text');
  });

  it('turns images into pages', async () => {
    const png = new Uint8Array(readFileSync('public/samples/sample-icon.png'));
    const jpg = new Uint8Array(readFileSync('public/samples/sample-photo.jpg'));
    const fit = await PDFDocument.load(await imagesToPdf([{ bytes: png, type: 'png' }], { pageSize: 'fit', orientation: 'auto', margin: 0 }));
    expect(fit.getPage(0).getSize()).toEqual({ width: 256, height: 256 });
    const a4 = await PDFDocument.load(await imagesToPdf([{ bytes: jpg, type: 'jpg' }, { bytes: png, type: 'png' }], { pageSize: 'a4', orientation: 'auto', margin: 20 }));
    expect(a4.getPageCount()).toBe(2);
    // The photo is wider than tall, so its page turns landscape
    expect(a4.getPage(0).getSize().width).toBeGreaterThan(a4.getPage(0).getSize().height);
  });

  it('explains files that are not PDFs', async () => {
    await expect(openPdf(new TextEncoder().encode('hello'))).rejects.toThrow('could not be read as a PDF');
  });
});

describe('Small text', () => {
  it('converts to superscript, subscript and small caps', () => {
    expect(smallText('Hello 2', 'superscript').text).toBe('ᴴᵉˡˡᵒ ²');
    expect(smallText('H2O', 'subscript').text).toBe('ₕ₂ₒ');
    expect(smallText('Small Caps', 'small-caps').text).toBe('ꜱᴍᴀʟʟ ᴄᴀᴘꜱ');
  });

  it('keeps and counts letters without a small form', () => {
    const r = smallText('quiz', 'superscript');
    expect(r.text).toBe('qᵘⁱᶻ');
    expect(r.kept).toBe(1);
    expect(smallText('bcd', 'subscript').kept).toBe(3);
  });

  it('shows every style and explains missing letters', async () => {
    const out = await run(fun, 'small-text-generator', { text: 'abc', style: 'subscript' });
    expect(out.result).toBe('ₐbc');
    expect(out.table.rows).toHaveLength(3);
    expect(out.note).toMatch(/2 characters have no small version/);
  });
});

describe('Fake name generator', () => {
  // A predictable "random" source for tests
  const seq = (seed = 1) => {
    let x = seed;
    return (n: number) => {
      x = (x * 1103515245 + 12345) % 2147483648;
      return x % n;
    };
  };
  const today = new Date(Date.UTC(2026, 9, 22));

  it('builds believable identities that are safely fictional', () => {
    for (const country of Object.keys(LOCALES) as Country[]) {
      const rand = seq(country.length * 7);
      for (let i = 0; i < 20; i++) {
        const p = makeIdentity(country, 'any', [18, 65], rand, today);
        expect(p.email).toMatch(/^[a-z._0-9]+@example\.(com|org|net)$/);
        expect(p.age).toBeGreaterThanOrEqual(18);
        expect(p.age).toBeLessThanOrEqual(65);
        // The birthday really gives that age today
        const [y, m, d] = p.birthday.split('-').map(Number);
        const hadBirthday = m - 1 < today.getUTCMonth() || (m - 1 === today.getUTCMonth() && d <= today.getUTCDate());
        expect(today.getUTCFullYear() - y - (hadBirthday ? 0 : 1)).toBe(p.age);
        expect(p.postcode).not.toContain('#');
      }
    }
  });

  it('uses fictional phone ranges for the US and UK', () => {
    const rand = seq(3);
    expect(makeIdentity('us', 'female', [30, 30], rand, today).phone).toMatch(/^\(\d{3}\) 555-01\d\d$/);
    expect(makeIdentity('uk', 'male', [30, 30], rand, today).phone).toMatch(/^07700 900\d{3}$/);
    expect(makeIdentity('uk', 'male', [30, 30], rand, today).gender).toBe('Male');
    expect(makeIdentity('de', 'any', [40, 40], rand, today).postcode).toMatch(/^\d{5}$/);
  });

  it('outputs CSV and JSON and checks the age range', async () => {
    const csv = identitiesToCsv([makeIdentity('fr', 'any', [20, 30], seq(5), today)]);
    expect(csv.split('\n')[0]).toBe('name,gender,birthday,age,email,username,phone,address,city,region,postcode,country,occupation');
    const many = await run(fun, 'fake-name-generator', { country: 'ca', count: 5, output: 'json' });
    expect(JSON.parse(many.result)).toHaveLength(5);
    expect(many.stats.People).toBe(5);
    const one = await run(fun, 'fake-name-generator', { country: 'in', count: 1 });
    expect(one.table.rows[0][0]).toBe('Name');
    expect(await fail(fun, 'fake-name-generator', { minAge: 60, maxAge: 30 })).toMatch(/minimum age/);
  });
});

describe('Citation generator', () => {
  const journal: Source = { type: 'journal', authors: [{ given: 'Jane Ann', family: 'Smith' }, { given: 'Kim', family: 'Lee' }], title: 'Learning in the browser', container: 'Journal of Web Studies', year: '2021', month: '3', volume: '12', issue: '4', pages: '101-118', doi: 'https://doi.org/10.1234/jws.2021.004' };
  const book: Source = { type: 'book', authors: [{ given: 'Ana', family: 'Ruiz' }], title: 'Designing small tools', publisher: 'Open Press', year: '2019', edition: '2' };
  const web: Source = { type: 'website', authors: [], organisation: 'World Health Organization', title: 'Healthy diet', container: 'World Health Organization', year: '2020', month: '4', day: '29', url: 'https://www.who.int/news-room/fact-sheets/detail/healthy-diet', accessed: '2026-10-22' };
  const text = (s: Source, style: Parameters<typeof formatCitation>[1]) => citationText(formatCitation(s, style));

  it('formats APA 7', () => {
    expect(text(journal, 'apa')).toBe('Smith, J. A., & Lee, K. (2021). Learning in the browser. Journal of Web Studies, 12(4), 101–118. https://doi.org/10.1234/jws.2021.004');
    expect(text(book, 'apa')).toBe('Ruiz, A. (2019). Designing small tools (2nd ed.). Open Press.');
    expect(text(web, 'apa')).toBe('World Health Organization. (2020, April 29). Healthy diet. https://www.who.int/news-room/fact-sheets/detail/healthy-diet');
    expect(text({ ...book, year: '' }, 'apa')).toContain('(n.d.)');
    expect(inTextCitation(journal, 'apa')).toBe('(Smith & Lee, 2021)');
  });

  it('formats MLA 9, Chicago and Harvard', () => {
    expect(text(journal, 'mla')).toBe('Smith, Jane Ann, and Kim Lee. “Learning in the browser.” Journal of Web Studies, vol. 12, no. 4, Mar. 2021, pp. 101–118. https://doi.org/10.1234/jws.2021.004.');
    expect(text(book, 'mla')).toBe('Ruiz, Ana. Designing small tools. 2nd ed., Open Press, 2019.');
    expect(text(web, 'mla')).toBe('“Healthy diet.” World Health Organization, 29 Apr. 2020, www.who.int/news-room/fact-sheets/detail/healthy-diet. Accessed 22 Oct. 2026.');
    expect(inTextCitation(web, 'mla')).toBe('(“Healthy diet”)');
    expect(text(journal, 'chicago')).toBe('Smith, Jane Ann, and Kim Lee. “Learning in the browser.” Journal of Web Studies 12, no. 4 (March 2021): 101–118. https://doi.org/10.1234/jws.2021.004.');
    expect(text(journal, 'harvard')).toBe('Smith, J.A. and Lee, K. (2021) ‘Learning in the browser’, Journal of Web Studies, 12(4), pp. 101–118. Available at: https://doi.org/10.1234/jws.2021.004.');
    expect(text(web, 'harvard')).toBe('World Health Organization (2020) Healthy diet. Available at: https://www.who.int/news-room/fact-sheets/detail/healthy-diet (Accessed: 22 October 2026).');
  });

  it('shortens long author lists and italicises titles', () => {
    const many: Source = { ...journal, authors: ['A', 'B', 'C', 'D'].map((f) => ({ given: 'X', family: f })) };
    expect(text(many, 'mla')).toMatch(/^A, X, et al\./);
    expect(text(many, 'harvard')).toMatch(/^A, X\. et al\. \(2021\)/);
    expect(inTextCitation(many, 'apa')).toBe('(A et al., 2021)');
    expect(citationHtml(formatCitation(book, 'apa'))).toBe('Ruiz, A. (2019). <i>Designing small tools</i> (2nd ed.). Open Press.');
  });

  it('reads DOIs and Crossref records', () => {
    expect(parseDoi('https://doi.org/10.1038/nature14539.')).toBe('10.1038/nature14539');
    expect(parseDoi('see doi:10.1000/xyz123 here')).toBe('10.1000/xyz123');
    expect(parseDoi('no doi')).toBeNull();
    const src = fromCrossref({ type: 'journal-article', title: ['Deep <i>learning</i>'], author: [{ given: 'Yann', family: 'LeCun' }], 'container-title': ['Nature'], issued: { 'date-parts': [[2015, 5, 27]] }, volume: '521', issue: '7553', page: '436-444', DOI: '10.1038/nature14539' });
    expect(src).toMatchObject({ type: 'journal', title: 'Deep learning', year: '2015', month: '5', container: 'Nature' });
    expect(fromCrossref({ type: 'book', title: ['A book'], publisher: 'P' }).type).toBe('book');
  });
});

describe('Invisible characters', () => {
  it('finds hidden characters with their positions', () => {
    const found = findInvisible('a​b c﻿');
    expect(found.map((f) => [f.index, f.code])).toEqual([
      [1, 'U+200B'],
      [3, 'U+00A0'],
      [5, 'U+FEFF'],
    ]);
    expect(findInvisible('plain text\nwith lines')).toEqual([]);
  });

  it('cleans text but keeps emoji sequences intact', () => {
    expect(cleanInvisible('pass​word x⁣')).toBe('password x');
    expect(cleanInvisible('\u{1F469}‍\u{1F4BB} and ❤️‍\u{1F525}')).toBe('\u{1F469}‍\u{1F4BB} and ❤️‍\u{1F525}');
  });
});

describe('Emoji picker data', () => {
  it('has named, searchable emoji', () => {
    expect(EMOJIS.length).toBeGreaterThan(400);
    for (const e of EMOJIS) {
      expect(e.char.length, e.name).toBeGreaterThan(0);
      expect(e.name, e.char).toMatch(/^[\p{L}\d]/u);
    }
    expect(searchEmoji('lol').map((e) => e.char)).toContain('😂');
    expect(searchEmoji('red heart').map((e) => e.char)).toContain('❤️');
    expect(codePoints('👍')).toEqual(['U+1F44D']);
  });
});

describe('HTML to Markdown', () => {
  const t = (text: string): MdNode => ({ nodeType: 3, nodeName: '#text', textContent: text, childNodes: [] });
  const el = (tag: string, children: MdNode[], attrs: Record<string, string> = {}): MdNode => ({
    nodeType: 1,
    nodeName: tag.toUpperCase(),
    textContent: children.map((c) => c.textContent).join(''),
    childNodes: children,
    getAttribute: (n) => attrs[n] ?? null,
  });

  it('converts headings, inline styles, links, lists and quotes', () => {
    const doc = el('div', [
      el('h1', [t('Title')]),
      el('p', [t('Some '), el('b', [t('bold ')]), t('and '), el('i', [t('italic')]), t(' with a '), el('a', [t('link')], { href: 'https://x.y' })]),
      el('ul', [el('li', [t('one')]), el('li', [t('two'), el('ol', [el('li', [t('nested')])])])]),
      el('blockquote', [t('Quote')]),
    ]);
    expect(htmlToMarkdown(doc)).toBe('# Title\n\nSome **bold** and *italic* with a [link](https://x.y)\n\n- one\n- two\n  1. nested\n\n> Quote');
  });

  it('escapes Markdown characters in text', () => {
    expect(htmlToMarkdown(el('div', [el('p', [t('2*3 = 6 #1')])]))).toBe('2\\*3 = 6 \\#1');
  });
});

describe('Video to GIF planning', () => {
  it('picks frame times and delays', () => {
    const plan = planFrames(10, 2, 3, 10);
    expect(plan.times).toHaveLength(30);
    expect(plan.times[0]).toBe(2);
    expect(plan.times[29]).toBeCloseTo(4.9);
    expect(plan.delay).toBe(100);
    // Clipped to the end of the video and to 20 seconds
    expect(planFrames(5, 4, 10, 10).span).toBeCloseTo(1);
    expect(planFrames(60, 0, 60, 15).times.length).toBe(300);
    expect(() => planFrames(Infinity, 0, 1, 10)).toThrow();
  });

  it('keeps the aspect ratio with even sizes', () => {
    expect(gifSize(1920, 1080, 480)).toEqual({ width: 480, height: 270 });
    expect(gifSize(300, 200, 480)).toEqual({ width: 300, height: 200 });
    expect(gifSize(641, 361, 321)).toEqual({ width: 322, height: 180 });
    expect(formatTime(75.25)).toBe('1:15.3');
  });
});

describe('Reverse image search', () => {
  it('accepts public image URLs only', () => {
    expect(validateImageUrl('upload.wikimedia.org/a.jpg')).toEqual({ ok: true, url: 'https://upload.wikimedia.org/a.jpg' });
    expect(validateImageUrl('')).toMatchObject({ ok: false });
    expect(validateImageUrl('data:image/png;base64,AAA')).toMatchObject({ ok: false, error: expect.stringMatching(/public link/) });
    expect(validateImageUrl('http://localhost/a.png')).toMatchObject({ ok: false });
    expect(validateImageUrl('ftp://x.com/a.png')).toMatchObject({ ok: false });
  });

  it('builds a link for each engine with the URL encoded', () => {
    const links = reverseSearchLinks('https://x.com/a b.jpg?s=1&t=2');
    expect(links.map((l) => l.name)).toEqual(['Google Lens', 'Bing Visual Search', 'Yandex Images', 'TinEye']);
    for (const l of links) expect(l.href).toContain(encodeURIComponent('https://x.com/a b.jpg?s=1&t=2'));
  });
});

describe('Text wrapping', () => {
  const measure = (s: string) => s.length * 10;

  it('wraps on words, keeps line breaks and splits long words', () => {
    expect(wrapLines('one two three four', 90, measure)).toEqual(['one two', 'three', 'four']);
    expect(wrapLines('a\nb', 1000, measure)).toEqual(['a', 'b']);
    expect(wrapLines('abcdefghij', 40, measure)).toEqual(['abcd', 'efgh', 'ij']);
    expect(wrapLines('no limit here', 0, measure)).toEqual(['no limit here']);
  });

  it('finds the largest font that fits a box', () => {
    const at = (size: number) => (s: string) => s.length * size * 0.6;
    const fit = fitFontSize('WHEN THE TESTS PASS', { width: 400, height: 100 }, at, { max: 80, min: 10, lineHeight: 1.1 });
    expect(fit.lines.length * fit.size * 1.1).toBeLessThanOrEqual(100);
    expect(fit.lines.every((l) => l.length * fit.size * 0.6 <= 400)).toBe(true);
    expect(fit.size).toBeGreaterThan(20);
  });
});

describe('Favicon package and new tool wiring', () => {
  it('writes the HTML tags and web manifest', () => {
    expect(faviconHtml('#112233')).toContain('<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">');
    expect(faviconHtml('#112233')).toContain('<meta name="theme-color" content="#112233">');
    const manifest = JSON.parse(webManifest('My Site', 'My Site', '#000000', '#ffffff'));
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
    expect(manifest.display).toBe('standalone');
  });

  it('has a processor or widget for every new tool, and size presets share the compressor', () => {
    for (const kb of ['20kb', '50kb', '100kb', '200kb', '1mb']) expect(image[`compress-image-to-${kb}`]).toBe(image['image-compressor']);
    const tools = catalog.flatMap((g) => g.tools);
    for (const slug of ['favicon-generator', 'svg-to-png', 'png-to-svg', 'text-to-image']) expect(image[slug], slug).toBeDefined();
    for (const slug of ['compress-image-to-20kb', 'compress-image-to-1mb']) {
      const t = tools.find((x) => x.slug === slug)!;
      expect(t.processorConfig.defaults).toEqual({ mode: 'size' });
      expect(t.processorConfig.batch).toBe(true);
    }
  });
});
