import { describe, expect, it } from 'vitest';
import {
  attendance,
  bigText,
  cbseGrade,
  circle,
  combinations,
  divisors,
  division,
  durationText,
  factorialBig,
  finalNeeded,
  fractionOp,
  isLeap,
  isPrime,
  isoToDay,
  isoWeek,
  lcmGcf,
  mixedText,
  nextPrime,
  parseDuration,
  parseFraction,
  parseNumberText,
  permutations,
  prevPrime,
  primeFactors,
  quadratic,
  roundSig,
  roundTo,
  roundToMultiple,
  scientific,
  sigFigs,
  simplifyRatio,
  triangleAAS,
  triangleFromSides,
  triangleSAS,
  triangleType,
  weightedGpa,
  workingDays,
} from '@/lib/math-tools';

describe('Numbers and fractions', () => {
  it('factorises and finds primes', () => {
    expect(primeFactors(360)).toEqual([[2, 3], [3, 2], [5, 1]]);
    expect(isPrime(97)).toBe(true);
    expect(isPrime(1)).toBe(false);
    expect(isPrime(1000000007)).toBe(true);
    expect(nextPrime(100)).toBe(101);
    expect(prevPrime(100)).toBe(97);
    expect(divisors(28)).toEqual([1, 2, 4, 7, 14, 28]);
    expect(lcmGcf([12, 18, 30])).toMatchObject({ gcf: 6, lcm: 180n });
  });

  it('parses and combines fractions', () => {
    expect(parseFraction('1 1/2')).toEqual({ n: 3, d: 2 });
    expect(parseFraction('0.75')).toEqual({ n: 3, d: 4 });
    expect(parseFraction('-2/4')).toEqual({ n: -1, d: 2 });
    expect(parseFraction('abc')).toBeNull();
    expect(fractionOp({ n: 1, d: 2 }, '+', { n: 1, d: 3 })).toEqual({ n: 5, d: 6 });
    expect(fractionOp({ n: 3, d: 4 }, '÷', { n: 1, d: 2 })).toEqual({ n: 3, d: 2 });
    expect(mixedText({ n: 7, d: 3 })).toBe('2 1/3');
    expect(mixedText({ n: -7, d: 3 })).toBe('-2 1/3');
  });
});

describe('Algebra, geometry and counting', () => {
  it('solves quadratics', () => {
    expect(quadratic(1, -3, 2)).toMatchObject({ kind: 'two', roots: [1, 2] });
    expect(quadratic(1, 2, 5)).toMatchObject({ kind: 'complex', re: -1, im: 2 });
  });

  it('solves triangles and circles', () => {
    const t = triangleFromSides(3, 4, 5)!;
    expect(t.area).toBeCloseTo(6, 9);
    expect(t.C).toBeCloseTo(90, 9);
    expect(triangleType(t)).toBe('Scalene, right');
    expect(triangleSAS(3, 4, 90)!.c).toBeCloseTo(5, 9);
    expect(triangleAAS(30, 60, 1)!.c).toBeCloseTo(2, 9);
    expect(triangleFromSides(1, 2, 3)).toBeNull();
    expect(circle('radius', 5).area).toBeCloseTo(78.5398, 4);
    expect(circle('circumference', 2 * Math.PI).r).toBeCloseTo(1, 12);
  });

  it('counts permutations and combinations exactly', () => {
    expect(permutations(10, 3, false)).toBe(720n);
    expect(combinations(10, 3, false)).toBe(120n);
    expect(combinations(5, 3, true)).toBe(35n);
    expect(combinations(52, 5, false)).toBe(2598960n);
    expect(bigText(factorialBig(20))).toBe('2.43290 × 10^18');
  });
});

describe('Ratios, rounding and notation', () => {
  it('simplifies ratios and rounds correctly', () => {
    expect(simplifyRatio([16, 24])).toEqual([2, 3]);
    expect(simplifyRatio([1.5, 2.5])).toEqual([3, 5]);
    expect(roundTo(1.005, 2)).toBe(1.01);
    expect(roundTo(2.5, 0, 'half-even')).toBe(2);
    expect(roundTo(3.5, 0, 'half-even')).toBe(4);
    expect(roundTo(-2.5, 0)).toBe(-3);
    expect(roundTo(1234, -2)).toBe(1200);
    expect(roundSig(0.0012345, 3)).toBe(0.00123);
    expect(roundToMultiple(17, 5)).toBe(15);
    expect(roundToMultiple(18, 5)).toBe(20);
  });

  it('reads and writes scientific notation', () => {
    expect(parseNumberText('4.5 × 10^3')).toBe(4500);
    expect(parseNumberText('1,23,000')).toBe(123000);
    expect(sigFigs('0.00450')).toBe(3);
    expect(sigFigs('1200')).toBe(2);
    expect(sigFigs('1200.')).toBe(4);
    expect(scientific(0.00045)).toMatchObject({ mantissa: 4.5, exponent: -4, engMantissa: 450, engExponent: -6 });
  });
});

describe('Education', () => {
  it('works out CGPA, grades and attendance', () => {
    expect(weightedGpa([{ gpa: 8, credits: 20 }, { gpa: 9, credits: 22 }]).cgpa).toBeCloseTo(8.5238, 4);
    expect(cbseGrade(85)[1]).toBe('A2');
    expect(division(62)).toBe('First class');
    expect(attendance(30, 50, 75)).toMatchObject({ pct: 60, mustAttend: 30 });
    expect(attendance(45, 50, 75)).toMatchObject({ pct: 90, canSkip: 10 });
    expect(finalNeeded(82, 30, 85)).toBeCloseTo(92, 9);
  });
});

describe('Dates and durations', () => {
  it('knows leap years and ISO weeks', () => {
    expect([2024, 1900, 2000, 2026].map(isLeap)).toEqual([true, false, true, false]);
    expect(isoWeek(isoToDay('2026-01-01'))).toMatchObject({ week: 1, year: 2026 });
    expect(isoWeek(isoToDay('2027-01-01'))).toMatchObject({ week: 53, year: 2026 });
    expect(isoWeek(isoToDay('2026-10-23')).week).toBe(43);
  });

  it('counts working days with Indian bank Saturdays and holidays', () => {
    const [s, e] = [isoToDay('2026-10-01'), isoToDay('2026-10-31')];
    expect(workingDays(s, e, 'sat-sun', new Set()).work).toBe(22);
    expect(workingDays(s, e, 'sat-sun', new Set([isoToDay('2026-10-02')])).work).toBe(21);
    expect(workingDays(s, e, 'second-fourth-sat', new Set()).work).toBe(25);
  });

  it('adds up durations', () => {
    expect(parseDuration('1:30')).toBe(5400);
    expect(parseDuration('2h 15m')).toBe(8100);
    expect(parseDuration('-0:45')).toBe(-2700);
    expect(parseDuration('90')).toBe(5400);
    expect(durationText(5400 + 8100 - 2700)).toBe('3:00:00');
  });
});
