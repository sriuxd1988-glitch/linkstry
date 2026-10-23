import { describe, expect, it } from 'vitest';
import {
  ampsFromWatts,
  carValue,
  carbonFootprint,
  dripPlan,
  evCharge,
  evVsPetrol,
  fertilizerPlan,
  idvDepreciation,
  inverterBackup,
  loveScore,
  ohmsLaw,
  parseSlabs,
  seedRate,
  shipmentVolume,
  slabCharge,
  solarPlan,
  splitByWeights,
  suryaGharSubsidy,
  tripCost,
  trucksNeeded,
} from '@/lib/practical-math';

describe('Car and travel', () => {
  it('depreciates cars and costs trips', () => {
    expect([0.3, 1.5, 4.5, 6].map(idvDepreciation)).toEqual([5, 20, 50, null]);
    expect(carValue(1000000, 15, 2).map((r) => Math.round(r.value))).toEqual([1000000, 850000, 722500]);
    expect(tripCost({ km: 300, kmPerL: 15, fuelPrice: 100, roundTrip: true, tolls: 400, parking: 200, perDay: 1500, days: 2, people: 4 })).toMatchObject({ distance: 600, litres: 40, fuel: 4000, total: 8000, perPerson: 2000 });
  });

  it('costs EV charging and compares EV with petrol', () => {
    const c = evCharge({ batteryKwh: 40, fromPct: 20, toPct: 80, tariff: 10, efficiencyPct: 90, kmPerKwh: 6 });
    expect(c.cost).toBeCloseTo(266.67, 2);
    expect(c.range).toBe(144);
    const e = evVsPetrol({ evPrice: 1500000, petrolPrice: 1000000, kmPerYear: 12000, kmPerL: 15, fuelPrice: 100, kmPerKwh: 6, tariff: 8, evService: 5000, petrolService: 10000, years: 8 });
    expect(e.yearly).toBe(69000);
    expect(e.breakEven).toBeCloseTo(7.246, 3);
  });
});

describe('Energy', () => {
  it('sizes rooftop solar with the PM Surya Ghar subsidy', () => {
    expect([1, 3, 5].map(suryaGharSubsidy)).toEqual([30000, 78000, 78000]);
    const s = solarPlan({ monthlyUnits: 300, sunHours: 5, panelWatt: 540, costPerKw: 50000, tariff: 7, subsidy: true });
    expect(s.kw).toBeCloseTo(2.5, 9);
    expect(s.panels).toBe(5);
    expect(s.subsidy).toBeCloseTo(72600, 6);
    expect(s.net).toBeCloseTo(62400, 6);
    expect(s.yearlyUnits).toBeCloseTo(3942, 6);
  });

  it('applies tariff slabs and emission factors', () => {
    expect(slabCharge(350, parseSlabs('100@3.5, 200@5.2, above@7')!).energy).toBeCloseTo(1740, 9);
    expect(parseSlabs('oops')).toBeNull();
    expect(carbonFootprint({ kwhMonth: 200, petrolLMonth: 0, dieselLMonth: 0, lpgCylindersYear: 0, flightKmYear: 0, meatMealsWeek: 0, people: 1 }).total).toBeCloseTo(1728, 9);
  });
});

describe('Electrical', () => {
  it('converts watts and amps and applies Ohm\'s law', () => {
    expect(ampsFromWatts(1000, 230, 'single')).toBeCloseTo(4.3478, 4);
    expect(ampsFromWatts(10000, 415, 'three', 0.8)).toBeCloseTo(17.39, 2);
    expect(ohmsLaw({ v: 12, i: 2 })).toMatchObject({ r: 6, p: 24 });
    expect(ohmsLaw({ p: 100, r: 4 })).toMatchObject({ v: 20, i: 5 });
    expect(ohmsLaw({ v: 1 })).toBeNull();
  });

  it('estimates inverter backup', () => {
    expect(inverterBackup({ batteryAh: 150, batteryV: 12, batteries: 1, loadW: 300, efficiencyPct: 85, dodPct: 80 })).toMatchObject({ wh: 1800, usable: 1224, hours: 4.08, inverterVa: 468.75 });
  });
});

describe('Logistics and agriculture', () => {
  it('works out shipment volume and trucks', () => {
    expect(shipmentVolume([{ l: 50, w: 40, h: 30, qty: 10, kg: 8 }], 5000)).toMatchObject({ cbm: 0.6, actual: 80, volumetric: 120, chargeable: 120 });
    expect(trucksNeeded(6000, 20).find((t) => t.name.startsWith('14 ft'))!.count).toBe(2);
  });

  it('plans seed, fertilizer and drip irrigation', () => {
    expect(seedRate({ sqm: 10000, rowCm: 20, plantCm: 10, seedsPerHill: 1, testWeightG: 40, germinationPct: 80 })).toMatchObject({ plants: 500000, kg: 25 });
    const f = fertilizerPlan({ n: 120, p: 60, k: 40, hectares: 1 });
    expect(f.dap.perHa).toBeCloseTo(130.43, 2);
    expect(f.urea.perHa).toBeCloseTo(209.83, 2);
    expect(f.mop.perHa).toBeCloseTo(66.67, 2);
    expect(dripPlan({ sqm: 4046.8564224, rowM: 1.5, dripperM: 0.5, lph: 4, hours: 2 })).toMatchObject({ drippers: 5395, flowLph: 21580, dailyLitres: 43160 });
  });
});

describe('Everyday', () => {
  it('splits bills and keeps love scores stable', () => {
    expect(splitByWeights(900, [1, 2])).toEqual([300, 600]);
    expect(loveScore('Ravi', 'Priya')).toBe(loveScore('priya', 'RAVI'));
    expect(loveScore('Ravi', 'Priya')).toBeGreaterThanOrEqual(40);
    expect(loveScore('Ravi', 'Priya')).toBeLessThanOrEqual(100);
  });
});
