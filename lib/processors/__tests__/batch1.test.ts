import { describe, expect, it } from 'vitest';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import { buildQrPayload, contrastRatio, isInverted, parseQrPayload, qrToSvg } from '@/lib/qr';
import { lorem } from '@/lib/processors/modules/text';
import { processors as text } from '@/lib/processors/modules/text';
import { compareTexts, unifiedPatch } from '@/lib/text-diff';
import { applyRatio, centredRect, moveRect, ratioLabel, resizeRect, roundRect } from '@/lib/crop';
import { codesToText, groupDigits, hexToText, parseInBase, textToCodes, textToHex, twosComplement } from '@/lib/processors/modules/encoding';
import { processors as encoding } from '@/lib/processors/modules/encoding';
import { bmr, describeNumbers, emi, grossUp, minutesBetween, parseNumbers, percentage, processors as calc } from '@/lib/processors/modules/calc';
const opts = { mode: 'line' as const, ignoreCase: false, ignoreWhitespace: false };

describe('text compare', () => {
  it('pairs changed lines and highlights the changed words', () => {
    const r = compareTexts('one\ntwo\nthree\nfour', 'one\nTWO 2\nthree\nfive\nsix', opts);
    expect(r.stats).toMatchObject({ unchanged: 2, changed: 2, added: 1, removed: 0 });
    const changed = r.rows[1];
    expect(changed.left).toMatchObject({ line: 2, type: 'changed' });
    expect(changed.right.segments.filter((s) => s.type === 'added').map((s) => s.text).join('')).toContain('TWO');
    expect(r.rows.at(-1)).toMatchObject({ left: { type: 'empty' }, right: { line: 5, type: 'added' } });
    expect(r.identical).toBe(false);
  });

  it('can ignore case and whitespace, keeping each side’s own text', () => {
    const r = compareTexts('Hello  World\n  b', 'hello world\nb', { mode: 'line', ignoreCase: true, ignoreWhitespace: true });
    expect(r.identical).toBe(true);
    expect(r.rows[0].left.segments[0].text).toBe('Hello  World');
    expect(r.rows[0].right.segments[0].text).toBe('hello world');
    expect(r.stats.similarity).toBe(100);
  });

  it('compares words and characters inline', () => {
    const words = compareTexts('the quick brown fox', 'the slow brown fox', { ...opts, mode: 'word' });
    expect(words.stats).toMatchObject({ added: 1, removed: 1, unchanged: 3, unit: 'words' });
    const chars = compareTexts('colour', 'color', { ...opts, mode: 'char' });
    expect(chars.stats).toMatchObject({ removed: 1, added: 0, unchanged: 5 });
  });

  it('writes a unified patch', () => {
    const patch = unifiedPatch('a\nb\n', 'a\nc\n');
    expect(patch).toContain('--- original.txt');
    expect(patch).toContain('-b');
    expect(patch).toContain('+c');
  });
});


describe('crop geometry', () => {
  const W = 1000;
  const H = 500;

  it('centres a box of the chosen ratio', () => {
    expect(centredRect(W, H, 1, 0.8)).toEqual({ x: 300, y: 50, w: 400, h: 400 });
    expect(centredRect(W, H, null, 0.5)).toEqual({ x: 250, y: 125, w: 500, h: 250 });
  });

  it('moves and resizes inside the image', () => {
    expect(moveRect({ x: 900, y: 0, w: 200, h: 100 }, 500, -50, W, H)).toMatchObject({ x: 800, y: 0 });
    expect(resizeRect({ x: 100, y: 100, w: 100, h: 100 }, 'se', 2000, 2000, null, W, H)).toEqual({ x: 100, y: 100, w: 900, h: 400 });
    // A locked 1:1 corner drag stops at the image edge and stays square
    const sq = resizeRect({ x: 100, y: 100, w: 100, h: 100 }, 'se', 2000, 0, 1, W, H);
    expect(sq.w).toBe(sq.h);
    expect(sq.y + sq.h).toBeLessThanOrEqual(H);
    // Edge drag keeps the ratio and the centre
    const edge = resizeRect({ x: 400, y: 200, w: 160, h: 90 }, 'e', 160, 0, 16 / 9, W, H);
    expect(edge.w / edge.h).toBeCloseTo(16 / 9);
    expect(edge.y + edge.h / 2).toBeCloseTo(245);
  });

  it('changes ratio around the centre and rounds to pixels', () => {
    const r = applyRatio({ x: 400, y: 200, w: 200, h: 100 }, 1, W, H);
    expect(r.w).toBeCloseTo(r.h);
    expect(r.x + r.w / 2).toBeCloseTo(500);
    expect(roundRect({ x: -2, y: 10.4, w: 2000, h: 50.6 }, W, H)).toEqual({ x: 0, y: 10, w: 1000, h: 51 });
    expect(ratioLabel(1920, 1080)).toBe('16:9');
    expect(ratioLabel(1000, 333)).toBe('3.00');
  });
});


describe('hex, character codes and number bases', () => {
  it('converts text to hex and back, with any separators and prefixes', () => {
    expect(textToHex('Hi é', { separator: ' ', prefix: '', upper: true })).toBe('48 69 20 C3 A9');
    expect(textToHex('Hi', { separator: '', prefix: '\\x', upper: false })).toBe('\\x48\\x69');
    expect(hexToText('0x48 0x69:20\\xC3%A9')).toMatchObject({ text: 'Hi é', encoding: 'UTF-8', bytes: 5 });
    expect(hexToText('E9')).toMatchObject({ text: 'é', encoding: 'Latin-1 (ISO-8859-1)' });
    expect(() => hexToText('4G')).toThrow('"G" is not a hex digit');
    expect(() => hexToText('486')).toThrow('two digits per byte');
  });

  it('converts text to character codes and back', () => {
    expect(textToCodes('Hé😀', 'codepoint', ' ')).toBe('72 233 128512');
    expect(textToCodes('é', 'utf8', ',')).toBe('195,169');
    expect(codesToText('72, 101, 108, 108, 111')).toEqual({ text: 'Hello', read: 'ASCII', count: 5 });
    expect(codesToText('99 97 102 195 169')).toMatchObject({ text: 'café', read: 'UTF-8 bytes' });
    expect(codesToText('99 97 102 233')).toMatchObject({ text: 'café', read: 'Unicode code points' });
    expect(() => codesToText('55296')).toThrow('not a valid character code');
  });

  it('parses numbers in any base', () => {
    expect(parseInBase('0xFF', 'auto')).toEqual({ value: 255n, base: 16 });
    expect(parseInBase('0b1010_1010', 'auto')).toEqual({ value: 170n, base: 2 });
    expect(parseInBase('-1,000', 'auto')).toEqual({ value: -1000n, base: 10 });
    expect(parseInBase('zz', 36).value).toBe(1295n);
    expect(parseInBase('18446744073709551616', 10).value).toBe(2n ** 64n);
    expect(() => parseInBase('102', 2)).toThrow('binary uses only 0 and 1');
    expect(() => parseInBase('ff', 'auto')).toThrow('contains letters');
    expect(() => parseInBase('1.5', 10)).toThrow('whole numbers');
    expect(twosComplement(-1n, 8)).toBe(255n);
    expect(() => twosComplement(200n, 8)).not.toThrow();
    expect(() => twosComplement(-129n, 8)).toThrow('does not fit');
    expect(groupDigits('11010110', 4)).toBe('1101 0110');
    expect(groupDigits('-1000000', 3)).toBe('-1 000 000');
  });

  it('shows every base, with two’s complement for negatives', async () => {
    const r = await encoding['number-base-converter'].execute({ text: '255\n-1', fromBase: '10', toBase: '16', width: '8' });
    expect(r.data!.result).toBe('FF\nFF');
    expect(r.data!.table.rows[0]).toEqual(['255', '255', '1111 1111', '377', 'FF']);
    expect(r.data!.table.rows[1][2]).toBe('1111 1111');
    expect(r.data!.stats['Fits in']).toBe('8-bit (unsigned only)');
    const big = await encoding['number-base-converter'].execute({ text: '1234567', toBase: 'custom', customTo: 36 });
    expect(big.data!.result).toBe('QGLJ');
    expect(big.data!.table.headers).toContain('Base 36');
  });
});


const run = async (slug: string, input: Record<string, unknown>) => {
  const r = await calc[slug].execute(input);
  if (!r.success) throw new Error(r.error);
  return r.data!;
};

describe('calculators', () => {
  it('works out every kind of percentage', () => {
    expect(percentage('of', { percent: 25, value: 80 }).value).toBe(20);
    expect(percentage('whatPercent', { part: 30, total: 120 }).value).toBe(25);
    expect(percentage('change', { from: 80, to: 100 }).sentence).toBe('From 80 to 100 is a 25% increase');
    expect(percentage('change', { from: -50, to: -25 }).value).toBe(50);
    expect(percentage('decrease', { value: 200, percent: 15 }).value).toBe(170);
    expect(percentage('difference', { a: 90, b: 110 }).value).toBe(20);
    expect(() => percentage('change', { from: 0, to: 5 })).toThrow('cannot be 0');
  });

  it('averages lists, with median, mode and standard deviation', async () => {
    expect(parseNumbers('1, 2;3\n4 -5.5 1e3')).toEqual([1, 2, 3, 4, -5.5, 1000]);
    const d = describeNumbers([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(d).toMatchObject({ mean: 5, median: 4.5, modes: [4], populationSd: 2, range: 7 });
    const w = await run('average-calculator', { text: '90, 3\n80, 1', weighted: true });
    expect(w.result).toBe('Weighted average: 87.5');
    await expect(run('average-calculator', { text: '90\n80, 1', weighted: true })).rejects.toThrow('Line 1');
  });

  it('stacks discounts and adds tax', async () => {
    const r = await run('discount-calculator', { price: 200, discount: 20, extraDiscount: 10 });
    expect(r.stats['Final price']).toBe('144.00');
    expect(r.stats['Total discount']).toBe('28%');
    expect(r.note).toContain('not 30%');
    expect((await run('discount-calculator', { mode: 'original', salePrice: 75, discount: 25 })).stats['Original price']).toBe('100.00');
    expect((await run('discount-calculator', { mode: 'percent', price: 80, salePrice: 60 })).stats.Discount).toBe('25%');
  });

  it('adds, removes and finds sales tax and GST', async () => {
    expect((await run('sales-tax-calculator', { amount: 100, rate: 8.25 })).stats['Total with tax']).toBe('108.25');
    expect((await run('sales-tax-calculator', { mode: 'remove', amount: 108.25, rate: 8.25 })).stats['Before tax']).toBe('100.00');
    expect((await run('sales-tax-calculator', { mode: 'rate', amount: 50, gross: 54 })).stats['Tax rate']).toBe('8%');
    const g = await run('gst-calculator', { amount: 1000, rate: '18' });
    expect(g.stats).toMatchObject({ 'GST (18%)': '₹180.00', 'CGST (9%)': '₹90.00', 'Total including GST': '₹1,180.00' });
    const inter = await run('gst-calculator', { amount: 1180, rate: '18', mode: 'remove', supply: 'inter' });
    expect(inter.stats).toMatchObject({ 'Taxable value': '₹1,000.00', 'IGST (18%)': '₹180.00' });
  });

  it('calculates loan instalments and a schedule that pays the loan off', async () => {
    expect(emi(100000, 10, 12)).toBeCloseTo(8791.59, 2);
    expect(emi(1200, 0, 12)).toBe(100);
    const r = await run('loan-emi-calculator', { principal: 2500000, rate: 8.5, tenure: 20 });
    expect(r.stats['Monthly payment (EMI)']).toBe('21,695.58');
    expect(r.stats['Total interest']).toBe('2,706,939.40');
    expect(r.table.rows).toHaveLength(20);
    expect(r.table.rows.at(-1)[3]).toBe('0.00');
  });

  it('works out payment fees both ways', async () => {
    expect(grossUp(100, 3.49, 0.49)).toBeCloseTo(104.12, 2);
    const r = await run('paypal-stripe-fee-calculator', { amount: 100, preset: 'stripe-us' });
    expect(r.stats).toMatchObject({ 'You receive': '96.80', Fee: '3.20' });
    const c = await run('paypal-stripe-fee-calculator', { amount: 100, mode: 'charge', preset: 'custom', percent: 5, fixed: 0 });
    expect(c.stats['Amount to charge']).toBe('105.26');
  });

  it('adds up hours, including overnight shifts', async () => {
    expect(minutesBetween('22:00', '06:30')).toBe(510);
    expect(minutesBetween('9am', '5:30 pm')).toBe(510);
    expect(() => minutesBetween('25:00', '1:00')).toThrow('not a valid time');
    const day = await run('hours-calculator', { start: '09:00', end: '17:30', breakMinutes: 30, rate: 20 });
    expect(day.stats).toMatchObject({ 'Time worked': '8h 00m', 'Decimal hours': '8', 'Pay at 20.00/h': '160.00' });
    const week = await run('hours-calculator', { mode: 'timesheet', shifts: 'Mon 9:00 - 17:30, 30\nTue 8:15-16:45, 45' });
    expect(week.stats['Time worked']).toBe('15h 45m');
    expect(week.table.rows[0][0]).toBe('Mon');
  });

  it('estimates calories with Mifflin-St Jeor', async () => {
    expect(bmr('female', 60, 165, 30)).toBeCloseTo(1320.25);
    const r = await run('calorie-calculator', { sex: 'female', age: 30, heightCm: 165, weightKg: 60, activity: '1.55' });
    expect(r.stats['Maintenance (TDEE)']).toBe('2,046 kcal/day');
    expect(r.table.rows[3][2]).toContain('not recommended');
    const imperial = await run('calorie-calculator', { sex: 'male', age: 40, units: 'imperial', heightFt: 5, heightIn: 10, weightLb: 180 });
    expect(imperial.stats['Basal metabolic rate (BMR)']).toMatch(/kcal/);
  });

  it('solves CPM for any of its three parts', async () => {
    expect((await run('cpm-calculator', { cost: 500, impressions: 100000 })).stats['CPM (cost per 1,000)']).toBe('5.00');
    expect((await run('cpm-calculator', { solve: 'cost', cpm: 12, impressions: 250000 })).result).toBe('Campaign cost: 3,000.00');
    const imp = await run('cpm-calculator', { solve: 'impressions', cost: 1000, cpm: 8, clicks: 250 });
    expect(imp.stats).toMatchObject({ Impressions: '125,000', 'CTR (click-through rate)': '0.2%', 'CPC (cost per click)': '4.00' });
  });
});

describe('QR codes', () => {
  it('builds standard payloads with proper escaping', () => {
    expect(buildQrPayload('url', { url: 'example.com/a' })).toBe('https://example.com/a');
    expect(buildQrPayload('url', { url: 'mailto:x@y.z' })).toBe('mailto:x@y.z');
    expect(buildQrPayload('wifi', { ssid: 'My;Net', password: 'p:ss"w', encryption: 'WPA', hidden: true })).toBe('WIFI:T:WPA;S:My\\;Net;P:p\\:ss\\"w;H:true;;');
    expect(buildQrPayload('wifi', { ssid: 'Open', password: 'ignored', encryption: 'nopass' })).toBe('WIFI:T:nopass;S:Open;;');
    expect(buildQrPayload('email', { email: 'a@b.co', subject: 'Hi there', body: 'x&y' })).toBe('mailto:a@b.co?subject=Hi%20there&body=x%26y');
    expect(buildQrPayload('phone', { phone: '+1 (555) 123-4567' })).toBe('tel:+15551234567');
    expect(buildQrPayload('sms', { phone: '555 1234', message: 'On my way' })).toBe('SMSTO:5551234:On my way');
    const card = buildQrPayload('vcard', { firstName: 'Ada', lastName: 'Lovelace', org: 'Engines, Ltd', tel: '+44 1234' });
    expect(card).toContain('N:Lovelace;Ada;;;');
    expect(card).toContain('ORG:Engines\\, Ltd');
    expect(card).toContain('TEL;TYPE=CELL:+441234');
    expect(buildQrPayload('wifi', { ssid: '' })).toBe('');
  });

  it('reads payloads back into fields', () => {
    expect(parseQrPayload('WIFI:T:WPA;S:My\\;Net;P:pa\\:ss;;')).toEqual({
      kind: 'Wi-Fi network',
      fields: [['Network name (SSID)', 'My;Net'], ['Password', 'pa:ss'], ['Security', 'WPA']],
    });
    expect(parseQrPayload('mailto:a@b.co?subject=Hi%20there').fields).toEqual([['To', 'a@b.co'], ['Subject', 'Hi there']]);
    expect(parseQrPayload('SMSTO:555:Hi: there').fields).toEqual([['To', '555'], ['Message', 'Hi: there']]);
    expect(parseQrPayload('https://example.com/x').kind).toBe('URL');
    expect(parseQrPayload('geo:51.5,-0.12').fields).toEqual([['Latitude', '51.5'], ['Longitude', '-0.12']]);
    expect(parseQrPayload('just text')).toEqual({ kind: 'Text', fields: [] });
  });

  it('round-trips through a real QR code and decoder', () => {
    const payload = buildQrPayload('vcard', { firstName: 'Zoë', lastName: 'Ng', contactEmail: 'zoe@example.com', address: '1 Main St, Springfield' });
    const code = QRCode.create(payload, { errorCorrectionLevel: 'M' });
    const n = code.modules.size;
    const scale = 4;
    const margin = 4;
    const size = (n + margin * 2) * scale;
    const pixels = new Uint8ClampedArray(size * size * 4).fill(255);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (code.modules.get(y, x))
          for (let dy = 0; dy < scale; dy++)
            for (let dx = 0; dx < scale; dx++) {
              const i = (((y + margin) * scale + dy) * size + (x + margin) * scale + dx) * 4;
              pixels[i] = pixels[i + 1] = pixels[i + 2] = 0;
            }
    const decoded = jsQR(pixels, size, size);
    expect(decoded?.data).toBe(payload);
    const fields = Object.fromEntries(parseQrPayload(decoded!.data).fields);
    expect(fields).toMatchObject({ Name: 'Zoë Ng', Email: 'zoe@example.com', Address: '1 Main St, Springfield' });
  });

  it('draws SVG and checks colours', () => {
    const svg = qrToSvg([[true, true, false], [false, true, false], [true, false, true]], { margin: 1, dark: '#000000', light: '#ffffff' });
    expect(svg).toContain('viewBox="0 0 5 5"');
    expect(svg).toContain('M1 1h2v1h-2z');
    expect(qrToSvg([[true]], { margin: 0, dark: '#000', light: 'transparent' })).not.toContain('<rect');
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21);
    expect(isInverted('#ffffff', '#000000')).toBe(true);
    expect(isInverted('#312e81', '#eef2ff')).toBe(false);
  });
});

describe('lorem ipsum', () => {
  it('makes the requested amount of text', async () => {
    const seq = (n: number) => Math.floor(n / 2);
    const paras = lorem({ count: 3, unit: 'paragraphs', startWithLorem: true }, seq);
    expect(paras).toHaveLength(3);
    expect(paras[0].startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit.')).toBe(true);
    expect(lorem({ count: 7, unit: 'words', startWithLorem: true }, seq)[0]).toBe('Lorem ipsum dolor sit amet consectetur adipiscing');
    expect(lorem({ count: 2, unit: 'words', startWithLorem: true }, seq)[0]).toBe('Lorem ipsum');
    expect(lorem({ count: 4, unit: 'list', startWithLorem: false }, seq)).toHaveLength(4);
    const html = await text['lorem-ipsum-generator'].execute({ count: 2, unit: 'list', format: 'html' });
    expect(html.data!.result).toMatch(/^<ul>\n {2}<li>Lorem ipsum dolor sit amet<\/li>\n {2}<li>.+<\/li>\n<\/ul>$/);
    expect(html.data!.extension).toBe('html');
    const words = await text['lorem-ipsum-generator'].execute({ count: 50, unit: 'words' });
    expect(words.data!.stats.Words).toBe('50');
    const bad = await text['lorem-ipsum-generator'].execute({ count: 500, unit: 'paragraphs' });
    expect(bad.error).toContain('200 paragraphs');
  });
});
