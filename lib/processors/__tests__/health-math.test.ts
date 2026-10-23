import { describe, expect, it } from 'vitest';
import {
  bodyFatCategory,
  caloriesBurned,
  cycleDates,
  dayToIso,
  dueDate,
  gainByWeek,
  gestation,
  harrisBenedict,
  heartRateZones,
  idealWeights,
  isoToDay,
  katchMcArdle,
  leanBodyMass,
  macros,
  mifflin,
  navyBodyFat,
  oneRepMax,
  sleepTimes,
  vo2Max,
  waistRatios,
  waterIntake,
  weightClass,
  weightLossPlan,
} from '@/lib/health-math';

describe('Energy', () => {
  it('estimates BMR with three formulas', () => {
    expect(mifflin('male', 80, 180, 30)).toBe(1780);
    expect(mifflin('female', 62, 165, 30)).toBeCloseTo(1340.25, 6);
    expect(harrisBenedict('male', 80, 180, 30)).toBeCloseTo(1853.632, 3);
    expect(katchMcArdle(80, 20)).toBeCloseTo(1752.4, 6);
  });

  it('plans weight loss and burns calories', () => {
    const p = weightLossPlan({ sex: 'male', kg: 80, cm: 180, age: 30, activity: 'moderate', goalKg: 70, kgPerWeek: 0.5 });
    expect(p.tdee).toBeCloseTo(2759, 6);
    expect(p.target).toBeCloseTo(2209, 6);
    expect(p.weeks).toBe(20);
    expect(p.tooLow).toBe(false);
    expect(caloriesBurned(8.3, 70, 30)).toBeCloseTo(290.5, 6);
    expect(macros(2000, { protein: 25, carbs: 50, fat: 25 })).toMatchObject({ protein: 125, carbs: 250 });
  });
});

describe('Body composition', () => {
  it('uses the US Navy formula', () => {
    expect(navyBodyFat({ sex: 'male', cm: 178, neck: 38, waist: 85 })).toBeCloseTo(16.436, 2);
    expect(navyBodyFat({ sex: 'female', cm: 165, neck: 33, waist: 75, hip: 100 })).toBeCloseTo(29.434, 2);
    expect(bodyFatCategory('male', 16.4)).toBe('Fitness');
    expect(bodyFatCategory('female', 29.4)).toBe('Average');
  });

  it('works out ideal weight, lean mass and waist ratios', () => {
    const ideal = idealWeights('male', 180);
    expect(ideal.Devine).toBeCloseTo(74.99, 1);
    expect(ideal.Robinson).toBeCloseTo(72.65, 1);
    expect(leanBodyMass('male', 80, 180).Boer).toBeCloseTo(61.42, 6);
    expect(leanBodyMass('female', 62, 165).James).toBeCloseTo(45.443, 2);
    expect(waistRatios({ sex: 'male', waist: 85, hip: 100, cm: 170 })).toMatchObject({ whr: 0.85, whtr: 0.5, highWhr: false });
  });
});

describe('Fitness', () => {
  it('estimates one-rep max, heart-rate zones and VO2 max', () => {
    const r = oneRepMax(100, 5);
    expect(r.Epley).toBeCloseTo(116.67, 2);
    expect(r.Brzycki).toBe(112.5);
    const hr = heartRateZones({ age: 30, resting: 60, formula: 'fox' });
    expect(hr.max).toBe(190);
    expect(hr.zones[2].low).toBe(151);
    expect(vo2Max({ method: 'cooper', metres: 2800 })).toBeCloseTo(51.31, 2);
    expect(vo2Max({ method: 'heart-rate', maxHr: 190, restHr: 60 })).toBeCloseTo(48.45, 2);
  });

  it('suggests water and sleep times', () => {
    expect(waterIntake({ kg: 70, exerciseMin: 30, hot: false, status: 'none' }).total).toBe(2800);
    expect(sleepTimes({ mode: 'wake', time: '06:30', fallAsleep: 15 })[0]).toMatchObject({ cycles: 6, time: '9:15 PM' });
    expect(sleepTimes({ mode: 'bed', time: '23:00', fallAsleep: 15 })[1]).toMatchObject({ cycles: 5, time: '6:45 AM' });
  });
});

describe('Pregnancy and cycles', () => {
  it('finds the due date by each method', () => {
    expect(dayToIso(dueDate({ method: 'lmp', date: '2026-01-01' }))).toBe('2026-10-08');
    expect(dayToIso(dueDate({ method: 'lmp', date: '2026-01-01', cycle: 30 }))).toBe('2026-10-10');
    expect(dayToIso(dueDate({ method: 'conception', date: '2026-01-15' }))).toBe('2026-10-08');
    expect(dayToIso(dueDate({ method: 'ultrasound', date: '2026-03-01', weeks: 8, days: 2 }))).toBe('2026-10-09');
    const g = gestation(isoToDay('2026-10-08'), isoToDay('2026-03-12'));
    expect(g).toMatchObject({ weeks: 10, days: 0, trimester: 1 });
  });

  it('predicts ovulation, fertile window and periods', () => {
    const c = cycleDates({ lmp: '2026-01-01', cycle: 28 })[0];
    expect(dayToIso(c.ovulation)).toBe('2026-01-15');
    expect(dayToIso(c.fertileStart)).toBe('2026-01-10');
    expect(dayToIso(c.nextPeriod)).toBe('2026-01-29');
  });

  it('follows IOM weight gain guidance', () => {
    expect(weightClass(22)).toBe('normal');
    expect(gainByWeek('normal', 20)).toEqual([expect.closeTo(2.95, 6), expect.closeTo(5.5, 6)]);
  });
});
