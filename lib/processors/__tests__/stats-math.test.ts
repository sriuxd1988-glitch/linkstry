import { describe, expect, it } from 'vitest';
import { binomialPmf, chiSquareCdf, describe as stats, fCdf, marginOfError, normalCdf, normalInv, pValue, sampleSize, tCdf, tInv } from '@/lib/stats-math';

describe('Distributions match standard tables', () => {
  it('normal', () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.9750021048517795, 12);
    expect(normalCdf(-3)).toBeCloseTo(0.0013498980316301, 14);
    expect(normalCdf(0)).toBe(0.5);
    expect(normalInv(0.975)).toBeCloseTo(1.959963984540054, 10);
    expect(normalInv(0.001)).toBeCloseTo(-3.090232306167813, 9);
  });

  it('Student t, chi-square and F', () => {
    expect(tCdf(2.228138851986, 10)).toBeCloseTo(0.975, 10);
    expect(tInv(0.975, 10)).toBeCloseTo(2.228138852, 8);
    expect(tCdf(0, 5)).toBeCloseTo(0.5, 14);
    expect(chiSquareCdf(3.841458820694124, 1)).toBeCloseTo(0.95, 10);
    expect(chiSquareCdf(11.0704976935, 5)).toBeCloseTo(0.95, 9);
    expect(fCdf(4.964602743, 1, 10)).toBeCloseTo(0.95, 8);
  });

  it('p-values', () => {
    expect(pValue(normalCdf(2), 'two')).toBeCloseTo(0.0455002638963584, 12);
    expect(pValue(normalCdf(-1.645), 'left')).toBeCloseTo(0.05, 3);
  });
});

describe('Descriptive statistics and sampling', () => {
  it('summarises data', () => {
    const d = stats([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(d.mean).toBe(5);
    expect(d.popSd).toBe(2);
    expect(d.sampleSd).toBeCloseTo(2.13809, 5);
  });

  it('binomial and sample size', () => {
    expect(binomialPmf(3, 10, 0.5)).toBeCloseTo(0.1171875, 12);
    expect(sampleSize({ confidence: 95, marginPct: 5, proportionPct: 50 }).n).toBe(385);
    expect(sampleSize({ confidence: 95, marginPct: 5, proportionPct: 50, population: 10000 }).n).toBe(370);
    expect(marginOfError({ confidence: 95, n: 385, proportionPct: 50 }).margin).toBeCloseTo(4.99, 2);
  });
});
