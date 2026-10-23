import { describe, expect, it } from 'vitest';
import { acLoad, brickwork, cans, concreteMaterials, dewPointC, downloadSeconds, heatIndexC, heatRisk, kwFromTorque, minCableSize, paint, resistorBands, resistorValue, shoeSizes, stairs, tiles, tyre, voltageDrop, windChillC } from '@/lib/home-math';

describe('Construction', () => {
  it('estimates concrete materials', () => {
    const c = concreteMaterials(1.35, 'M20');
    expect(c.dry).toBeCloseTo(2.079, 6);
    expect(c.cementKg).toBeCloseTo(544.32, 2);
    expect(c.bags).toBeCloseTo(10.886, 3);
    expect(c.sandM3).toBeCloseTo(0.567, 6);
    expect(c.aggregateM3).toBeCloseTo(1.134, 6);
  });

  it('counts bricks, tiles and paint', () => {
    expect(brickwork({ lengthM: 3, heightM: 3, thicknessM: 0.23, openingsM2: 0, brick: 'modular', jointMm: 10, mortar: [1, 6], wastePct: 0 }).bricks).toBeCloseTo(1035, 6);
    expect(tiles({ areaM2: 12, tileMm: [600, 600], gapMm: 0, wastePct: 0 }).count).toBe(34);
    expect(tiles({ areaM2: 12, tileMm: [600, 600], gapMm: 0, wastePct: 10, perBox: 4 })).toMatchObject({ count: 37, boxes: 10 });
    expect(paint({ wallSqft: 404, ceilingSqft: 0, coats: 2, sqftPerLitre: 120, primer: false }).litres).toBeCloseTo(6.733, 3);
    expect(cans(6.8)).toEqual({ 4: 1, 1: 3 });
  });

  it('plans stairs and AC size', () => {
    const s = stairs({ riseMm: 3000, maxRiserMm: 170, treadMm: 270, widthMm: 1000 });
    expect(s).toMatchObject({ risers: 18, treads: 17, run: 4590, comfortable: true });
    expect(s.riser).toBeCloseTo(166.67, 2);
    const ac = acLoad({ areaSqft: 150, heightFt: 10, climate: 'hot', sunny: false, topFloor: false, people: 2, kitchen: false });
    expect(ac.btu).toBe(12000);
    expect(ac.recommend).toBe(1);
    expect(acLoad({ areaSqft: 180, heightFt: 10, climate: 'very-hot', sunny: true, topFloor: true, people: 3, kitchen: false }).recommend).toBe(2);
    expect(acLoad({ areaSqft: 180, heightFt: 10, climate: 'hot', sunny: false, topFloor: false, people: 2, kitchen: false }).recommend).toBe(1.5);
  });
});

describe('Electrical and vehicles', () => {
  it('calculates voltage drop and minimum cable', () => {
    const v = voltageDrop({ amps: 16, lengthM: 20, mm2: 2.5, material: 'copper', phase: 'single', volts: 230 });
    expect(v.drop).toBeCloseTo(4.4032, 4);
    expect(v.pct).toBeCloseTo(1.914, 3);
    expect(minCableSize({ amps: 32, lengthM: 40, material: 'copper', phase: 'single', volts: 230, maxPct: 3 })).toBe(10);
  });

  it('reads and writes resistor colours', () => {
    expect(resistorValue(['brown', 'black'], 'red')).toBe(1000);
    expect(resistorValue(['yellow', 'violet'], 'orange')).toBe(47000);
    expect(resistorBands(4700, 2)).toMatchObject({ bands: ['yellow', 'violet'], multiplier: 'red' });
    expect(resistorBands(4.7, 2)).toMatchObject({ bands: ['yellow', 'violet'], multiplier: 'gold' });
    expect(resistorBands(220000, 3)).toMatchObject({ bands: ['red', 'red', 'black'], multiplier: 'orange' });
  });

  it('sizes tyres and converts torque', () => {
    const a = tyre(185, 65, 15);
    expect(a.sidewall).toBeCloseTo(120.25, 6);
    expect(a.diameter).toBeCloseTo(621.5, 6);
    expect(tyre(195, 55, 16).diameter).toBeCloseTo(620.9, 6);
    expect(kwFromTorque(200, 4000)).toBeCloseTo(83.776, 3);
  });
});

describe('Everyday', () => {
  it('converts shoe sizes', () => {
    expect(shoeSizes({ system: 'uk', size: 8 })).toMatchObject({ uk: 8, usMen: 9, usWomen: 10, eu: 42 });
    expect(shoeSizes({ system: 'eu', size: 42 }).uk).toBe(8);
  });

  it('works out heat index, dew point and wind chill', () => {
    // NWS table: 90 °F at 70% humidity feels like about 106 °F (41.1 °C)
    expect(heatIndexC(32.222, 70)).toBeCloseTo(41.1, 0);
    expect(dewPointC(30, 70)).toBeCloseTo(23.93, 2);
    expect(windChillC(-10, 30)).toBeCloseTo(-19.5, 1);
    expect(heatRisk(45)).toMatch(/^Danger/);
  });

  it('times downloads', () => {
    expect(downloadSeconds(4000, 100)).toBe(320);
    expect(downloadSeconds(1000, 100, 20)).toBeCloseTo(100, 9);
  });
});
