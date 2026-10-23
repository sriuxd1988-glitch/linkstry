import { describe, expect, it } from 'vitest';
import { formatClock, fromRoman, integerToWords, parseClock, toOrdinal, toRoman, wordsToNumber, processors as calc } from '@/lib/processors/modules/calc';
import { convertFuel, humanDuration, processors as units } from '@/lib/processors/modules/units';

const run = async (map: Record<string, { execute: (i: unknown) => Promise<{ success: boolean; data?: any; error?: string }> }>, slug: string, input: Record<string, unknown>) => {
  const r = await map[slug].execute(input);
  if (!r.success) throw new Error(r.error);
  return r.data!;
};

describe('new unit converters', () => {
  it('converts with exact definitions', async () => {
    expect((await run(units, 'area-converter', { value: 1, fromUnit: 'ac', toUnit: 'm²' })).value).toBe(4046.8564224);
    expect((await run(units, 'area-converter', { value: 1, fromUnit: 'ac', toUnit: 'cent' })).value).toBe(100);
    expect((await run(units, 'volume-converter', { value: 1, fromUnit: 'US gal', toUnit: 'L' })).value).toBe(3.785411784);
    expect((await run(units, 'pressure-converter', { value: 1, fromUnit: 'atm', toUnit: 'psi' })).value).toBeCloseTo(14.6959, 4);
    expect((await run(units, 'energy-converter', { value: 1, fromUnit: 'kWh', toUnit: 'BTU' })).value).toBeCloseTo(3412.14, 2);
    expect((await run(units, 'power-converter', { value: 1, fromUnit: 'hp', toUnit: 'kW' })).value).toBeCloseTo(0.7457, 4);
    expect((await run(units, 'angle-converter', { value: Math.PI, fromUnit: 'rad', toUnit: 'deg' })).value).toBe(180);
    expect((await run(units, 'torque-converter', { value: 100, fromUnit: 'N·m', toUnit: 'lbf·ft' })).value).toBeCloseTo(73.756, 3);
    expect((await run(units, 'data-transfer-rate-converter', { value: 100, fromUnit: 'Mbit/s', toUnit: 'MB/s' })).value).toBe(12.5);
    expect((await run(units, 'parts-per-converter', { value: 2.5, fromUnit: '%', toUnit: 'ppm' })).value).toBe(25000);
    expect((await run(units, 'frequency-converter', { value: 60, fromUnit: 'rpm', toUnit: 'Hz' })).value).toBe(1);
  });

  it('adds helpful extras', async () => {
    expect(humanDuration(90061)).toBe('1 day 1 h');
    expect(humanDuration(0.0025)).toBe('2.5 ms');
    expect((await run(units, 'time-converter', { value: 1000000, fromUnit: 's', toUnit: 'day' })).stats['In everyday units']).toBe('11 days 13 h');
    expect((await run(units, 'data-transfer-rate-converter', { value: 100, fromUnit: 'Mbit/s', toUnit: 'MB/s' })).stats['Download 1 GB in']).toBe('1 min 20 s');
  });

  it('converts fuel economy, an inverse unit', async () => {
    expect(convertFuel(5, 'L/100km', 'km/L')).toBe(20);
    expect(convertFuel(30, 'mpg (US)', 'L/100km')).toBeCloseTo(7.84, 2);
    expect(convertFuel(30, 'mpg (UK)', 'mpg (US)')).toBeCloseTo(24.98, 2);
    const r = await run(units, 'fuel-economy-converter', { value: 8, fromUnit: 'L/100km', toUnit: 'mpg (US)' });
    expect(r.value).toBeCloseTo(29.4, 1);
    await expect(run(units, 'fuel-economy-converter', { value: 0, fromUnit: 'km/L', toUnit: 'mpg (US)' })).rejects.toThrow('above 0');
  });
});

describe('pace, Roman numerals and number words', () => {
  it('converts pace and predicts race times', async () => {
    expect(parseClock('5:30')).toBe(330);
    expect(parseClock('1:05:00')).toBe(3900);
    expect(parseClock('5.5')).toBe(330);
    expect(formatClock(3725)).toBe('1:02:05');
    expect(() => parseClock('5:75')).toThrow('more than 59');
    const r = await run(calc, 'pace-converter', { value: '5:00', unit: 'min/km' });
    expect(r.stats).toMatchObject({ 'Pace per mile': '8:03 min/mile', Speed: '12 km/h' });
    expect(r.table.rows.find((x: string[]) => x[0] === 'Marathon')[1]).toBe('3:30:59');
    const race = await run(calc, 'pace-converter', { mode: 'race', distance: '42195', time: '4:00:00' });
    expect(race.stats['Pace per km']).toBe('5:41 min/km');
    expect((await run(calc, 'pace-converter', { value: '10', unit: 'mph' })).stats['Pace per mile']).toBe('6:00 min/mile');
  });

  it('converts Roman numerals both ways', async () => {
    expect(toRoman(1994).roman).toBe('MCMXCIV');
    expect(toRoman(3999).roman).toBe('MMMCMXCIX');
    expect(toRoman(5000).roman).toBe('V̅');
    expect(() => toRoman(0)).toThrow('no zero');
    expect(fromRoman('mmxxv')).toEqual({ value: 2025, standard: true });
    expect(fromRoman('IIII')).toEqual({ value: 4, standard: false });
    expect(() => fromRoman('ABC')).toThrow('not Roman numerals');
    const r = await run(calc, 'roman-numeral-converter', { text: '2025\nXLII\n1,994' });
    expect(r.result).toBe('MMXXV\n42\nMCMXCIV');
    expect(r.table.rows[0][2]).toBe('M (1000) + M (1000) + X (10) + X (10) + V (5)');
  });

  it('writes numbers in words and reads them back', async () => {
    expect(integerToWords(1234567n, 'international', false)).toBe('one million two hundred thirty-four thousand five hundred sixty-seven');
    expect(integerToWords(1005n, 'international', true)).toBe('one thousand and five');
    expect(integerToWords(12345678n, 'indian', false)).toBe('one crore twenty-three lakh forty-five thousand six hundred seventy-eight');
    expect(integerToWords(10n ** 12n, 'indian', false)).toBe('one lakh crore');
    expect(toOrdinal('twenty-one')).toBe('twenty-first');
    expect(toOrdinal('forty')).toBe('fortieth');
    expect((await run(calc, 'number-to-words', { text: '1,250.75', currency: 'USD', letterCase: 'upper' })).result).toBe('ONE THOUSAND TWO HUNDRED FIFTY DOLLARS AND SEVENTY-FIVE CENTS ONLY');
    expect((await run(calc, 'number-to-words', { text: '250000', currency: 'INR' })).result).toBe('Two lakh fifty thousand rupees only');
    expect((await run(calc, 'number-to-words', { text: '-3.14' })).result).toBe('Minus three point one four');
    expect(wordsToNumber('two million five hundred thousand and twelve')).toBe('2500012');
    expect(wordsToNumber('one lakh twenty thousand')).toBe('120000');
    expect(wordsToNumber('five thousand crore')).toBe('50000000000');
    expect(wordsToNumber('minus forty-two point five')).toBe('-42.5');
    expect(() => wordsToNumber('twelve bananas')).toThrow('"bananas"');
  });
});

import { deobfuscateJs, inferSchema, jsonPaths, jsonToReadable, mergeSchemas, processors as code } from '@/lib/processors/modules/code';
import { formatSubtitleTime, parseSubtitles, processors as textTools } from '@/lib/processors/modules/text';
import { buildUtmUrl, parseFaqs, parseYouTube, parseYouTubeTime, processors as seo } from '@/lib/processors/modules/seo';
import { GATEWAY_TEST_CARDS, luhn, luhnCheckDigit, randomTestCard, processors as fun } from '@/lib/processors/modules/fun';

describe('JSON and developer tools', () => {
  it('infers a JSON Schema, merging array items', async () => {
    const s = inferSchema({ id: 1, email: 'a@b.co', tags: ['x'], when: '2025-01-02T03:04:05Z' }, { formats: true, examples: false, strict: false });
    expect(s).toMatchObject({ type: 'object', required: ['id', 'email', 'tags', 'when'], properties: { id: { type: 'integer' }, email: { format: 'email' }, tags: { type: 'array', items: { type: 'string' } }, when: { format: 'date-time' } } });
    const merged = mergeSchemas(inferSchema({ a: 1, b: 'x' }, { formats: false, examples: false, strict: false }), inferSchema({ a: 1.5, c: null }, { formats: false, examples: false, strict: false }));
    expect(merged.required).toEqual(['a']);
    expect(merged.properties.a).toEqual({ type: 'number' });
    expect(Object.keys(merged.properties)).toEqual(['a', 'b', 'c']);
    expect(mergeSchemas({ type: 'string' }, { type: 'null' })).toEqual({ type: ['string', 'null'] });
    const r = await run(code, 'json-schema-generator', { text: '[{"name":"Ada","age":36},{"name":"Alan"}]', required: 'all', strict: true });
    const schema = JSON.parse(r.result);
    expect(schema.$schema).toContain('2020-12');
    expect(schema.items.required).toEqual(['name']);
    expect(schema.items.additionalProperties).toBe(false);
  });

  it('turns JSON into readable text and paths', async () => {
    const data = { userName: 'Ada', roles: ['admin', 'dev'], address: { city: 'Leeds' }, 'odd key': 1 };
    expect(jsonToReadable(data, { humanize: true })).toEqual(['User name: Ada', 'Roles:', '  • admin', '  • dev', 'Address:', '  City: Leeds', 'Odd key: 1']);
    expect(jsonPaths(data)).toContainEqual(['roles[1]', 'dev']);
    expect(jsonPaths(data)).toContainEqual(['["odd key"]', 1]);
    expect((await run(code, 'json-to-text', { text: '{"a":{"b":[1,2]}}', format: 'paths' })).result).toBe('a.b[0] = 1\na.b[1] = 2');
  });

  it('converts TSV with the CSV engine', async () => {
    const r = await run(code, 'tsv-to-json', { text: 'name\tage\nAda\t36', delimiter: '\t' });
    expect(JSON.parse(r.result)).toEqual([{ name: 'Ada', age: 36 }]);
    const t = await run(code, 'json-to-tsv', { text: '[{"a":1,"b":"x y"}]', delimiter: '\t' });
    expect(t.result).toBe('a\tb\r\n1\tx y');
  });

  it('undoes common JavaScript obfuscation', async () => {
    const src = "var _0xa=['log','Hello\\x20world'];console[_0xa[0x0]](_0xa[1]);var ok=!0,no=!1,u=void 0,n=0xff;";
    const { code: out, counts } = deobfuscateJs(src, { strings: true, arrays: true, numbers: true, booleans: true, properties: true });
    expect(out).toContain("console.log('Hello world')");
    expect(out).toContain('ok=true,no=false,u=undefined,n=255');
    expect(counts['String array lookups inlined']).toBe(2);
    const r = await run(code, 'js-deobfuscator', { text: src });
    expect(r.result).toContain("console.log('Hello world');");
  });

  it('converts subtitles between SRT and WebVTT, with a time shift', async () => {
    const srt = '1\n00:00:01,000 --> 00:00:04,500\nHello\n\n2\n00:00:05,000 --> 00:00:07,250\n<i>World</i>';
    expect(parseSubtitles(srt)).toHaveLength(2);
    expect(formatSubtitleTime(3723004, ',')).toBe('01:02:03,004');
    const vtt = await run(textTools, 'srt-to-vtt', { text: srt, shift: 500 });
    expect(vtt.result).toBe('WEBVTT\n\n00:00:01.500 --> 00:00:05.000\nHello\n\n00:00:05.500 --> 00:00:07.750\n<i>World</i>\n');
    const back = await run(textTools, 'vtt-to-srt', { text: 'WEBVTT\n\nNOTE hi\n\nintro\n00:01.000 --> 00:03.000 align:start\n<v Ada>Hi there</v>' });
    expect(back.result).toBe('1\n00:00:01,000 --> 00:00:03,000\nHi there\n');
    expect(back.fileName).toBe('subtitles.srt');
  });

  it('builds UTM links, FAQ schema and YouTube embeds', async () => {
    expect(buildUtmUrl('example.com/p?x=1#top', { utm_source: 'News Letter', utm_medium: '' }, { lowercase: true, spaces: 'underscore' })).toBe('https://example.com/p?x=1&utm_source=news_letter#top');
    const utm = await run(seo, 'utm-builder', { url: 'https://example.com', source: 'facebook', medium: 'social', campaign: 'Spring Sale', spaces: 'encode', lowercase: false });
    expect(utm.result).toBe('https://example.com/?utm_source=facebook&utm_medium=social&utm_campaign=Spring%20Sale');
    expect(parseFaqs('Q: One?\nA: Yes.\n\nQ: Two?\nA: No,\nnot at all.')).toEqual([{ q: 'One?', a: 'Yes.' }, { q: 'Two?', a: 'No,\nnot at all.' }]);
    const faq = await run(seo, 'faq-schema-generator', { text: 'Q: Is it </script> safe?\nA: Yes' });
    expect(faq.result).toContain('"@type": "FAQPage"');
    expect(faq.result).toContain('<\\/script>');
    expect(parseYouTube('https://youtu.be/dQw4w9WgXcQ?t=1m30s')).toEqual({ id: 'dQw4w9WgXcQ', start: 90, list: undefined });
    expect(parseYouTube('https://www.youtube.com/shorts/dQw4w9WgXcQ').id).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeTime('1:02:03')).toBe(3723);
    const yt = await run(seo, 'youtube-embed-code-generator', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', autoplay: true, loop: true });
    expect(yt.result).toContain('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&mute=1&loop=1&playlist=dQw4w9WgXcQ&rel=0');
    expect(yt.note).toContain('muted');
  });

  it('lists gateway test cards and generates Luhn-valid ones', async () => {
    for (const [, n] of GATEWAY_TEST_CARDS) expect(luhn(n.replace(/\s/g, ''))).toBe(true);
    expect(luhnCheckDigit('7992739871')).toBe(3);
    for (const brand of ['visa', 'amex', 'diners', 'rupay']) {
      const c = randomTestCard(brand);
      expect(luhn(c.number)).toBe(true);
      expect(c.number.length).toBe(brand === 'amex' ? 15 : brand === 'diners' ? 14 : 16);
      expect(c.cvv.length).toBe(brand === 'amex' ? 4 : 3);
    }
    const r = await run(fun, 'test-credit-card-generator', { mode: 'random', brand: 'mastercard', count: 3, format: 'json' });
    expect(JSON.parse(r.result)).toHaveLength(3);
  });
});

import { sortLines, toHashtag } from '@/lib/processors/modules/text';

describe('text tools', () => {
  const base = { caseSensitive: false, column: 0, delimiter: ',', ignoreArticles: false };
  it('sorts lines in many ways', async () => {
    expect(sortLines(['item10', 'item9', 'Item1'], { ...base, order: 'natural' })).toEqual(['Item1', 'item9', 'item10']);
    expect(sortLines(['b', 'a', 'C'], { ...base, order: 'az' })).toEqual(['a', 'b', 'C']);
    expect(sortLines(['$1,200 laptop', '$30 mouse', 'no price', '$450 phone'], { ...base, order: 'numeric-desc' })).toEqual(['$1,200 laptop', '$450 phone', '$30 mouse', 'no price']);
    expect(sortLines(['ccc', 'a', 'bb'], { ...base, order: 'length' })).toEqual(['a', 'bb', 'ccc']);
    expect(sortLines(['Bob,30', 'Ada,36', 'Cy,25'], { ...base, order: 'numeric', column: 2 })).toEqual(['Cy,25', 'Bob,30', 'Ada,36']);
    expect(sortLines(['The Zoo', 'An Apple', 'Beta'], { ...base, order: 'az', ignoreArticles: true })).toEqual(['An Apple', 'Beta', 'The Zoo']);
    const r = await run(textTools, 'text-sorter', { text: 'b\na\nB\n\na', unique: true, order: 'az' });
    expect(r.result).toBe('a\nb');
    expect(r.stats['Duplicates removed']).toBe(2);
  });

  it('generates random words that match the filters', async () => {
    const r = await run(textTools, 'random-word-generator', { count: 5, minLength: 5, maxLength: 5, startsWith: 'b' });
    const words = r.result.split('\n');
    expect(words).toHaveLength(5);
    expect(new Set(words).size).toBe(5);
    for (const w of words) expect(w).toMatch(/^b[a-z]{4}$/);
    await expect(run(textTools, 'random-word-generator', { startsWith: 'qqq' })).rejects.toThrow('No words match');
  });

  it('makes hashtags from words and phrases', async () => {
    expect(toHashtag('summer sale 2025', 'pascal')).toBe('#SummerSale2025');
    expect(toHashtag('summer sale', 'camel')).toBe('#summerSale');
    expect(toHashtag('Café Crème', 'lower')).toBe('#cafécrème');
    expect(toHashtag('2025', 'pascal')).toBe('');
    const words = await run(textTools, 'text-to-hashtags', { text: 'The best travel photos of the summer #travel' });
    expect(words.result).toBe('#Best #Travel #Photos #Summer');
    const lines = await run(textTools, 'text-to-hashtags', { text: 'digital marketing\nsocial media tips', mode: 'lines' });
    expect(lines.result).toBe('#DigitalMarketing #SocialMediaTips');
  });

  it('separates a list with commas and writes a disclaimer', async () => {
    expect((await run(textTools, 'comma-separator', { text: 'a\nb\n\nc', splitBy: 'newline', joinWith: 'comma' })).result).toBe('a,b,c');
    const d = await run(seo, 'disclaimer-generator', { company: 'Acme', website: 'acme.blog', email: 'hi@acme.blog', kind: 'financial', affiliate: true });
    expect(d.result).toContain('## 2. Not financial advice');
    expect(d.result).toContain('## 3. Affiliate links');
    expect(d.result).not.toContain('Sponsored content');
  });
});

import { decodeIcoBitmap, encodeBmp, encodeIco, parseIco, sniffImage } from '@/lib/image-formats';
import { readFileSync } from 'node:fs';

describe('image formats', () => {
  const px = { width: 2, height: 1, data: new Uint8Array([255, 0, 0, 255, 0, 0, 255, 0]) };

  it('writes 24-bit and 32-bit BMP files', () => {
    const bmp = encodeBmp(px, { background: [255, 255, 255] });
    const v = new DataView(bmp.buffer);
    expect(String.fromCharCode(bmp[0], bmp[1])).toBe('BM');
    expect(v.getUint32(2, true)).toBe(bmp.length);
    expect(v.getUint16(28, true)).toBe(24);
    // Rows are padded to 4 bytes: 2 pixels × 3 bytes = 6 -> 8
    expect(bmp.length).toBe(54 + 8);
    // First pixel red (stored BGR), second fully transparent blue blended onto white
    expect([...bmp.subarray(54, 60)]).toEqual([0, 0, 255, 255, 255, 255]);
    const withAlpha = encodeBmp(px, { alpha: true });
    expect(new DataView(withAlpha.buffer).getUint16(28, true)).toBe(32);
    expect([...withAlpha.subarray(122, 130)]).toEqual([0, 0, 255, 255, 255, 0, 0, 0]);
  });

  it('builds and reads ICO files', () => {
    const fakePng = (n: number) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, n]);
    const ico = encodeIco([{ size: 16, png: fakePng(1) }, { size: 256, png: fakePng(2) }]);
    const entries = parseIco(ico);
    expect(entries.map((e) => [e.width, e.kind, e.bytes[4]])).toEqual([[16, 'png', 1], [256, 'png', 2]]);
    expect(() => parseIco(new Uint8Array([1, 2, 3, 4, 5, 6]))).toThrow('not an ICO');
    const sample = parseIco(new Uint8Array(readFileSync('public/samples/sample-favicon.ico')));
    expect(sample.map((e) => e.width)).toEqual([16, 32, 48, 256]);
  });

  it('decodes classic bitmap icons with their transparency mask', () => {
    // 2×1 icon, 24-bit, AND mask makes the second pixel transparent
    const header = new Uint8Array(40);
    const hv = new DataView(header.buffer);
    hv.setUint32(0, 40, true);
    hv.setInt32(4, 2, true);
    hv.setInt32(8, 2, true);
    hv.setUint16(12, 1, true);
    hv.setUint16(14, 24, true);
    const pixels = new Uint8Array([0, 0, 255, 0, 255, 0, 0, 0]); // red, green (BGR) + padding
    const mask = new Uint8Array([0b01000000, 0, 0, 0]);
    const out = decodeIcoBitmap(new Uint8Array([...header, ...pixels, ...mask]));
    expect([...out.data]).toEqual([255, 0, 0, 255, 0, 255, 0, 0]);
  });

  it('recognises image types from their bytes', () => {
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))?.ext).toBe('png');
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.ext).toBe('jpg');
    expect(sniffImage(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))?.ext).toBe('svg');
    expect(sniffImage(new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
  });
});
