import { describe, expect, it } from 'vitest';
import { alcoholGrams, bsa, ckdStage, cockcroftGault, egfrCkdEpi2021, midParentalHeight, molarMass, parseFormula, schwartz, sdt, widmark } from '@/lib/science-math';

describe('Clinical formulas', () => {
  it('estimates kidney function', () => {
    // Reference values from published CKD-EPI 2021 calculators
    expect(egfrCkdEpi2021(1.0, 50, 'female')).toBeCloseTo(68.6, 1);
    expect(egfrCkdEpi2021(1.0, 50, 'male')).toBeCloseTo(91.7, 1);
    expect(egfrCkdEpi2021(0.6, 30, 'female')).toBeGreaterThan(120);
    expect(ckdStage(68).stage).toBe('G2');
    expect(ckdStage(14).stage).toBe('G5');
    expect(cockcroftGault(1.0, 60, 72, 'male')).toBeCloseTo(80, 9);
    expect(schwartz(0.5, 120)).toBeCloseTo(99.12, 2);
  });

  it('calculates body surface area', () => {
    const b = bsa(170, 70);
    expect(b.Mosteller).toBeCloseTo(1.8181, 4);
    expect(b['Du Bois']).toBeCloseTo(1.8097, 3);
  });

  it('estimates blood alcohol with the Widmark formula', () => {
    const g = alcoholGrams(650, 5) + alcoholGrams(60, 42.8);
    expect(g).toBeCloseTo(45.90, 2);
    const w = widmark({ grams: g, kg: 70, sex: 'male', hours: 1 });
    expect(w.peak).toBeCloseTo(0.0964, 4);
    expect(w.now).toBeCloseTo(0.0814, 4);
    expect(w.hoursTo(0.03)).toBeCloseTo((0.0814 - 0.03) / 0.015, 2);
  });

  it('predicts adult height from the parents', () => {
    expect(midParentalHeight(175, 160, 'male')).toEqual({ target: 174, low: 165.5, high: 182.5 });
    expect(midParentalHeight(175, 160, 'female').target).toBe(161);
  });
});

describe('Science', () => {
  it('solves speed, distance and time', () => {
    expect(sdt({ distanceKm: 150, hours: 2.5 }).kmh).toBe(60);
    expect(sdt({ distanceKm: 150, kmh: 60 }).hours).toBe(2.5);
    expect(sdt({ kmh: 60, hours: 2.5 }).distanceKm).toBe(150);
  });

  it('parses formulas and molar masses', () => {
    expect(molarMass('H2O').total).toBeCloseTo(18.015, 3);
    expect(molarMass('C6H12O6').total).toBeCloseTo(180.156, 3);
    expect(molarMass('Ca(OH)2').total).toBeCloseTo(74.092, 3);
    expect(molarMass('CuSO4·5H2O').total).toBeCloseTo(249.677, 3);
    expect(parseFormula('K4[Fe(CN)6]')).toEqual({ K: 4, Fe: 1, C: 6, N: 6 });
    expect(() => parseFormula('Xx2')).toThrow(/Unknown element/);
    expect(() => parseFormula('Ca(OH2')).toThrow(/Unmatched/);
  });
});
