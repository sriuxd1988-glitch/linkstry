import { describe, expect, it } from 'vitest';
import { area2d, baseOp, decOp, decToString, detectSequence, eliminate, fibonacci, halfLife, haversine, longDivision, matMul, parseDec, parseInBase, parseMatrix, slopeOf, solid, toBase } from '@/lib/math-extra';

describe('Geometry and coordinates', () => {
  it('areas, volumes and surfaces', () => {
    expect(area2d('circle', { r: 5 }).area).toBeCloseTo(78.5398, 4);
    expect(area2d('ellipse', { a: 5, b: 3 }).perimeter).toBeCloseTo(25.527, 3);
    expect(area2d('polygon', { n: 6, a: 2 }).area).toBeCloseTo(10.3923, 4);
    expect(solid('cone', { r: 3, h: 4 })).toMatchObject({ slant: 5 });
    expect(solid('cone', { r: 3, h: 4 }).surface).toBeCloseTo(75.398, 3);
    expect(solid('frustum', { R: 4, r: 2, h: 3 }).volume).toBeCloseTo(28 * Math.PI, 9);
    expect(solid('sphere', { r: 1 }).volume).toBeCloseTo((4 / 3) * Math.PI, 12);
  });

  it('slope and great-circle distance', () => {
    expect(slopeOf(1, 2, 4, 8)).toMatchObject({ m: 2, intercept: 0 });
    expect(slopeOf(1, 2, 4, 8).angle).toBeCloseTo(63.435, 3);
    expect(haversine(0, 0, 0, 1).km).toBeCloseTo(111.195, 3);
    expect(haversine(0, 0, 0, 1).bearing).toBeCloseTo(90, 9);
  });
});

describe('Sequences', () => {
  it('recognises common patterns', () => {
    expect(fibonacci(10)).toBe(55n);
    expect(fibonacci(100)).toBe(354224848179261915075n);
    expect(detectSequence([2, 5, 8, 11])!.next(5)).toBe(14);
    expect(detectSequence([3, 6, 12])!.next(5)).toBe(48);
    expect(detectSequence([1, 4, 9, 16])).toMatchObject({ kind: 'quadratic' });
    expect(detectSequence([1, 4, 9, 16])!.next(5)).toBeCloseTo(25, 9);
    expect(detectSequence([1, 1, 2, 3, 5])).toMatchObject({ kind: 'fibonacci' });
    expect(detectSequence([1, 1, 2, 3, 5])!.next(7)).toBe(13);
    expect(detectSequence([1, 7, 2, 9])).toBeNull();
  });
});

describe('Binary, hex and big numbers', () => {
  it('does base arithmetic', () => {
    expect(toBase(baseOp(parseInBase('1011', 2)!, '+', parseInBase('110', 2)!).value, 2)).toBe('10001');
    expect(baseOp(parseInBase('FF', 16)!, 'and', parseInBase('0F', 16)!).value).toBe(15n);
    expect(baseOp(parseInBase('1010', 2)!, 'not', 0n, 8).value).toBe(245n);
    expect(parseInBase('12', 2)).toBeNull();
  });

  it('keeps decimals exact', () => {
    expect(decToString(decOp(parseDec('0.1')!, '+', parseDec('0.2')!))).toBe('0.3');
    expect(decToString(decOp(parseDec('123456789012345678901234567890')!, '*', parseDec('987654321')!))).toBe((123456789012345678901234567890n * 987654321n).toString());
    expect(decToString(decOp(parseDec('1')!, '/', parseDec('3')!, 20))).toBe('0.33333333333333333333');
    expect(decToString(decOp(parseDec('2')!, '^', parseDec('100')!))).toBe('1267650600228229401496703205376');
    expect(decToString(decOp(parseDec('1.5')!, '^', parseDec('2')!))).toBe('2.25');
    expect(decToString(decOp(parseDec('7.5')!, '/', parseDec('0.25')!))).toBe('30');
  });

  it('shows long division with repeating decimals', () => {
    expect(longDivision(22n, 7n)).toMatchObject({ whole: 3n, remainder: 1n, repeating: '3.(142857)' });
    const d = longDivision(1234n, 4n);
    expect(d.decimal).toBe('308.5');
    expect(d.quotientDigits).toBe('308');
    expect(d.steps.map((s) => s.q)).toEqual([0n, 3n, 0n, 8n]);
  });
});

describe('Matrices and decay', () => {
  it('solves matrices', () => {
    const a = parseMatrix('1 2\n3 4')!;
    expect(eliminate(a)).toMatchObject({ det: -2, rank: 2 });
    const inv = eliminate(a).inverse!;
    expect(matMul(a, inv).flat().map((v) => Math.round(v * 1e9) / 1e9 + 0)).toEqual([1, 0, 0, 1]);
    expect(eliminate(parseMatrix('1 2; 2 4')!)).toMatchObject({ det: 0, rank: 1, inverse: null });
    expect(eliminate(parseMatrix('6 1 1\n4 -2 5\n2 8 7')!).det).toBeCloseTo(-306, 9);
    expect(parseMatrix('1 2\n3')).toBeNull();
  });

  it('applies half-life', () => {
    expect(halfLife({ solve: 'remaining', n0: 100, half: 5730, t: 11460 }).nt).toBeCloseTo(25, 9);
    expect(halfLife({ solve: 'time', n0: 100, nt: 25, half: 5730 }).t).toBeCloseTo(11460, 6);
    expect(halfLife({ solve: 'halfLife', n0: 100, nt: 50, t: 10 }).half).toBeCloseTo(10, 9);
  });
});
