/**
 * Health, fitness and pregnancy maths (Batch C5). Pure functions, unit-tested.
 * Formulas are the standard published ones (named in each function); results are estimates, not medical advice.
 */

export type Sex = 'male' | 'female';

// ---------- Energy ----------

export const ACTIVITY: Record<string, { label: string; factor: number }> = {
  sedentary: { label: 'Sedentary (little or no exercise)', factor: 1.2 },
  light: { label: 'Light (exercise 1-3 days a week)', factor: 1.375 },
  moderate: { label: 'Moderate (exercise 3-5 days a week)', factor: 1.55 },
  active: { label: 'Active (exercise 6-7 days a week)', factor: 1.725 },
  athlete: { label: 'Very active (hard training or physical job)', factor: 1.9 },
};

/** Mifflin-St Jeor (1990) - the most accurate everyday formula */
export const mifflin = (sex: Sex, kg: number, cm: number, age: number) => 10 * kg + 6.25 * cm - 5 * age + (sex === 'male' ? 5 : -161);
/** Harris-Benedict, revised by Roza & Shizgal (1984) */
export const harrisBenedict = (sex: Sex, kg: number, cm: number, age: number) => (sex === 'male' ? 88.362 + 13.397 * kg + 4.799 * cm - 5.677 * age : 447.593 + 9.247 * kg + 3.098 * cm - 4.33 * age);
/** Katch-McArdle - uses lean mass, so it needs body fat % */
export const katchMcArdle = (kg: number, bodyFatPct: number) => 370 + 21.6 * kg * (1 - bodyFatPct / 100);

/** Roughly 7,700 kcal of deficit per kg of body weight lost */
export const KCAL_PER_KG = 7700;

export function weightLossPlan(o: { sex: Sex; kg: number; cm: number; age: number; activity: string; goalKg: number; kgPerWeek: number }) {
  const bmr = mifflin(o.sex, o.kg, o.cm, o.age);
  const tdee = bmr * ACTIVITY[o.activity].factor;
  const losing = o.goalKg < o.kg;
  const change = Math.abs(o.kg - o.goalKg);
  const dailyDelta = (o.kgPerWeek * KCAL_PER_KG) / 7;
  const target = losing ? tdee - dailyDelta : tdee + dailyDelta;
  const weeks = o.kgPerWeek > 0 ? change / o.kgPerWeek : Infinity;
  const floor = o.sex === 'male' ? 1500 : 1200;
  return { bmr, tdee, target, dailyDelta, weeks, days: Math.ceil(weeks * 7), losing, tooLow: losing && target < floor, floor };
}

/** Calories from MET: kcal = MET × weight (kg) × hours (Compendium of Physical Activities) */
export const ACTIVITIES_MET: Record<string, { label: string; met: number }> = {
  'walking-slow': { label: 'Walking, slow (4 km/h)', met: 3.0 },
  walking: { label: 'Walking, moderate (5 km/h)', met: 3.5 },
  'walking-brisk': { label: 'Walking, brisk (6.4 km/h)', met: 5.0 },
  'running-8': { label: 'Running (8 km/h)', met: 8.3 },
  'running-10': { label: 'Running (10 km/h)', met: 9.8 },
  'running-12': { label: 'Running (12 km/h)', met: 11.8 },
  'cycling-leisure': { label: 'Cycling, leisurely (under 16 km/h)', met: 4.0 },
  cycling: { label: 'Cycling, moderate (16-19 km/h)', met: 6.8 },
  'cycling-fast': { label: 'Cycling, fast (20-22 km/h)', met: 8.0 },
  'swimming-easy': { label: 'Swimming, easy', met: 5.8 },
  swimming: { label: 'Swimming, vigorous laps', met: 9.8 },
  'skipping-rope': { label: 'Skipping rope', met: 11.8 },
  'weights-light': { label: 'Weight training, light', met: 3.5 },
  weights: { label: 'Weight training, vigorous', met: 6.0 },
  hiit: { label: 'Circuit / HIIT training', met: 8.0 },
  yoga: { label: 'Yoga (hatha)', met: 2.5 },
  'power-yoga': { label: 'Power yoga', met: 4.0 },
  aerobics: { label: 'Aerobics / Zumba', met: 7.3 },
  dancing: { label: 'Dancing, general', met: 5.0 },
  stairs: { label: 'Climbing stairs', met: 8.0 },
  elliptical: { label: 'Elliptical trainer, moderate', met: 5.0 },
  rowing: { label: 'Rowing machine, moderate', met: 7.0 },
  badminton: { label: 'Badminton, social', met: 5.5 },
  cricket: { label: 'Cricket (batting, bowling)', met: 4.8 },
  football: { label: 'Football, casual', met: 7.0 },
  tennis: { label: 'Tennis, singles', met: 8.0 },
  basketball: { label: 'Basketball, game', met: 8.0 },
  housework: { label: 'Housework, cleaning', met: 3.3 },
  gardening: { label: 'Gardening', met: 3.8 },
};

export const caloriesBurned = (met: number, kg: number, minutes: number) => (met * kg * minutes) / 60;

export type MacroPreset = 'balanced' | 'high-protein' | 'low-carb' | 'keto';
export const MACRO_SPLITS: Record<MacroPreset, { label: string; protein: number; carbs: number; fat: number }> = {
  balanced: { label: 'Balanced', protein: 25, carbs: 50, fat: 25 },
  'high-protein': { label: 'High protein', protein: 35, carbs: 40, fat: 25 },
  'low-carb': { label: 'Low carb', protein: 30, carbs: 20, fat: 50 },
  keto: { label: 'Keto', protein: 20, carbs: 5, fat: 75 },
};

/** Grams of each macro for a calorie target (protein and carbs 4 kcal/g, fat 9 kcal/g) */
export function macros(calories: number, split: { protein: number; carbs: number; fat: number }) {
  return {
    protein: (calories * split.protein) / 100 / 4,
    carbs: (calories * split.carbs) / 100 / 4,
    fat: (calories * split.fat) / 100 / 9,
  };
}

// ---------- Body composition ----------

/** US Navy body fat formula (centimetres) */
export function navyBodyFat(o: { sex: Sex; cm: number; neck: number; waist: number; hip?: number }) {
  if (o.sex === 'male') return 495 / (1.0324 - 0.19077 * Math.log10(o.waist - o.neck) + 0.15456 * Math.log10(o.cm)) - 450;
  return 495 / (1.29579 - 0.35004 * Math.log10(o.waist + (o.hip ?? 0) - o.neck) + 0.221 * Math.log10(o.cm)) - 450;
}

/** Deurenberg (1991): body fat from BMI and age, for adults */
export const bmiBodyFat = (sex: Sex, bmi: number, age: number) => 1.2 * bmi + 0.23 * age - 10.8 * (sex === 'male' ? 1 : 0) - 5.4;

/** American Council on Exercise body fat categories */
export function bodyFatCategory(sex: Sex, pct: number) {
  const [essential, athlete, fitness, average] = sex === 'male' ? [6, 14, 18, 25] : [14, 21, 25, 32];
  if (pct < essential) return 'Essential fat';
  if (pct < athlete) return 'Athletes';
  if (pct < fitness) return 'Fitness';
  if (pct < average) return 'Average';
  return 'Obese';
}

export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;

/** Ideal body weight formulas (kg) - all start from 5 feet (152.4 cm) and add a fixed amount per inch */
export function idealWeights(sex: Sex, cm: number) {
  const inchesOver5ft = Math.max(0, cm / 2.54 - 60);
  const m = sex === 'male';
  return {
    Robinson: (m ? 52 : 49) + (m ? 1.9 : 1.7) * inchesOver5ft,
    Miller: (m ? 56.2 : 53.1) + (m ? 1.41 : 1.36) * inchesOver5ft,
    Devine: (m ? 50 : 45.5) + 2.3 * inchesOver5ft,
    Hamwi: (m ? 48 : 45.5) + (m ? 2.7 : 2.2) * inchesOver5ft,
  };
}

/** Weight range for a BMI range at a height */
export const weightForBmi = (bmiValue: number, cm: number) => bmiValue * (cm / 100) ** 2;

/** Lean body mass formulas (kg) */
export function leanBodyMass(sex: Sex, kg: number, cm: number) {
  const m = sex === 'male';
  return {
    Boer: m ? 0.407 * kg + 0.267 * cm - 19.2 : 0.252 * kg + 0.473 * cm - 48.3,
    James: m ? 1.1 * kg - 128 * (kg / cm) ** 2 : 1.07 * kg - 148 * (kg / cm) ** 2,
    Hume: m ? 0.3281 * kg + 0.33929 * cm - 29.5336 : 0.29569 * kg + 0.41813 * cm - 43.2933,
  };
}

export function waistRatios(o: { sex: Sex; waist: number; hip: number; cm?: number }) {
  const whr = o.waist / o.hip;
  const limit = o.sex === 'male' ? 0.9 : 0.85;
  return { whr, whtr: o.cm ? o.waist / o.cm : undefined, limit, highWhr: whr >= limit, highWaistAsian: o.waist >= (o.sex === 'male' ? 90 : 80) };
}

// ---------- Fitness ----------

/** One-rep max formulas */
export function oneRepMax(weight: number, reps: number) {
  if (reps === 1) return { Epley: weight, Brzycki: weight, Lombardi: weight, OConner: weight };
  return {
    Epley: weight * (1 + reps / 30),
    Brzycki: (weight * 36) / (37 - reps),
    Lombardi: weight * reps ** 0.1,
    OConner: weight * (1 + 0.025 * reps),
  };
}
/** Typical % of 1RM you can lift for 1-12 reps */
export const REP_PERCENT = [100, 95, 93, 90, 87, 85, 83, 80, 77, 75, 70, 67];

export function heartRateZones(o: { age: number; resting?: number; formula: 'fox' | 'tanaka' }) {
  const max = o.formula === 'tanaka' ? 208 - 0.7 * o.age : 220 - o.age;
  const at = (p: number) => (o.resting ? (max - o.resting) * (p / 100) + o.resting : max * (p / 100));
  const zones = [
    { zone: 1, name: 'Very light (warm-up, recovery)', from: 50, to: 60 },
    { zone: 2, name: 'Light (fat burning, endurance)', from: 60, to: 70 },
    { zone: 3, name: 'Moderate (aerobic fitness)', from: 70, to: 80 },
    { zone: 4, name: 'Hard (threshold)', from: 80, to: 90 },
    { zone: 5, name: 'Maximum (sprints)', from: 90, to: 100 },
  ].map((z) => ({ ...z, low: at(z.from), high: at(z.to) }));
  return { max, zones, reserve: o.resting ? max - o.resting : undefined };
}

export type Vo2Method = 'heart-rate' | 'cooper' | 'mile-run';
/** VO₂ max (ml/kg/min): Uth heart-rate ratio, Cooper 12-minute run, or 1.5-mile run time */
export function vo2Max(o: { method: Vo2Method; maxHr?: number; restHr?: number; metres?: number; minutes?: number }) {
  if (o.method === 'heart-rate') return 15.3 * ((o.maxHr ?? 0) / (o.restHr ?? 1));
  if (o.method === 'cooper') return ((o.metres ?? 0) - 504.9) / 44.73;
  return 3.5 + 483 / (o.minutes ?? 1);
}

/** Daily water: ~35 ml per kg, plus exercise, heat, pregnancy and breastfeeding */
export function waterIntake(o: { kg: number; exerciseMin: number; hot: boolean; status: 'none' | 'pregnant' | 'breastfeeding' }) {
  const base = o.kg * 35;
  const exercise = (o.exerciseMin / 30) * 350;
  const heat = o.hot ? 500 : 0;
  const extra = o.status === 'pregnant' ? 300 : o.status === 'breastfeeding' ? 700 : 0;
  return { base, exercise, heat, extra, total: base + exercise + heat + extra };
}

export const PROTEIN_GOALS: Record<string, { label: string; low: number; high: number }> = {
  sedentary: { label: 'Mostly sitting, no regular exercise', low: 0.8, high: 1.0 },
  active: { label: 'Regular exercise / sports', low: 1.2, high: 1.6 },
  muscle: { label: 'Building muscle (strength training)', low: 1.6, high: 2.2 },
  'fat-loss': { label: 'Losing fat while keeping muscle', low: 1.6, high: 2.4 },
  older: { label: 'Over 65', low: 1.0, high: 1.2 },
  pregnant: { label: 'Pregnant or breastfeeding', low: 1.1, high: 1.3 },
};

/** Approximate protein in common foods (grams per serving) */
export const PROTEIN_FOODS: [string, number][] = [
  ['1 egg', 6],
  ['100 g chicken breast (cooked)', 31],
  ['100 g fish (cooked)', 22],
  ['100 g paneer', 18],
  ['100 g tofu', 8],
  ['1 cup cooked dal (200 g)', 14],
  ['1 cup cooked chickpeas / rajma (160 g)', 14],
  ['1 cup milk (250 ml)', 8],
  ['200 g curd / yogurt', 7],
  ['100 g Greek yogurt', 10],
  ['1 scoop whey protein (30 g)', 24],
  ['30 g almonds or peanuts', 6],
  ['2 rotis', 6],
  ['50 g soya chunks (dry)', 26],
];

// ---------- Sleep ----------

export const SLEEP_CYCLE_MIN = 90;
const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};
export const minutesToClock = (min: number) => {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${((h + 11) % 12) + 1}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Bedtimes for a wake-up time (or wake-up times for a bedtime) that end on a full 90-minute cycle */
export function sleepTimes(o: { mode: 'wake' | 'bed'; time: string; fallAsleep: number }) {
  const t = toMin(o.time);
  return [6, 5, 4, 3].map((cycles) => {
    const sleep = cycles * SLEEP_CYCLE_MIN;
    const at = o.mode === 'wake' ? t - sleep - o.fallAsleep : t + o.fallAsleep + sleep;
    return { cycles, hours: sleep / 60, time: minutesToClock(at) };
  });
}

/** National Sleep Foundation recommended hours by age */
export const SLEEP_BY_AGE: [string, string][] = [
  ['Newborn (0-3 months)', '14-17 hours'],
  ['Infant (4-11 months)', '12-15 hours'],
  ['Toddler (1-2 years)', '11-14 hours'],
  ['Preschool (3-5 years)', '10-13 hours'],
  ['School age (6-13 years)', '9-11 hours'],
  ['Teen (14-17 years)', '8-10 hours'],
  ['Adult (18-64 years)', '7-9 hours'],
  ['Older adult (65+)', '7-8 hours'],
];

// ---------- Pregnancy & cycles ----------

const DAY = 86400000;
/** "2026-10-23" -> whole days since 1970 (no time zones involved) */
export const isoToDay = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY) : NaN;
};
export const dayToIso = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** "8 Oct 2026" or "Thu, 8 Oct 2026" - the same in every browser locale */
export const formatDay = (day: number, withWeekday = false) => {
  const d = new Date(day * DAY);
  return `${withWeekday ? `${WEEKDAYS[d.getUTCDay()]}, ` : ''}${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

export type DueDateMethod = 'lmp' | 'conception' | 'ivf3' | 'ivf5' | 'ultrasound';

/**
 * Due date as a day number. Naegele's rule: LMP + 280 days, shifted by (cycle − 28) for longer or shorter cycles.
 * Conception + 266; IVF day-3 transfer + 263, day-5 transfer + 261; ultrasound: scan date + (280 − gestational age).
 */
export function dueDate(o: { method: DueDateMethod; date: string; cycle?: number; weeks?: number; days?: number }) {
  const d = isoToDay(o.date);
  switch (o.method) {
    case 'lmp':
      return d + 280 + ((o.cycle ?? 28) - 28);
    case 'conception':
      return d + 266;
    case 'ivf3':
      return d + 263;
    case 'ivf5':
      return d + 261;
    case 'ultrasound':
      return d + 280 - ((o.weeks ?? 0) * 7 + (o.days ?? 0));
  }
}

/** How far along on a date, from the due date: gestational age = 280 − days left */
export function gestation(due: number, on: number) {
  const ga = 280 - (due - on);
  const weeks = Math.floor(ga / 7);
  const trimester = ga < 14 * 7 ? 1 : ga < 28 * 7 ? 2 : 3;
  return { ga, weeks, days: ga - weeks * 7, trimester, daysLeft: due - on, pct: Math.min(100, Math.max(0, (ga * 100) / 280)) };
}

export const PREGNANCY_MILESTONES: [number, string][] = [
  [4, 'A home pregnancy test usually turns positive (around the missed period)'],
  [6, 'Heartbeat may be seen on an early ultrasound'],
  [12, 'Dating / NT scan (11-14 weeks)'],
  [14, 'Second trimester begins'],
  [20, 'Anatomy (anomaly) scan (18-22 weeks)'],
  [24, 'Glucose screening for gestational diabetes (24-28 weeks)'],
  [28, 'Third trimester begins'],
  [37, 'Full term begins'],
  [40, 'Due date'],
];

/** Ovulation ≈ next period − luteal phase (usually 14 days); fertile window = 5 days before to 1 day after */
export function cycleDates(o: { lmp: string; cycle: number; luteal?: number; periodLength?: number; count?: number }) {
  const start = isoToDay(o.lmp);
  const luteal = o.luteal ?? 14;
  return Array.from({ length: o.count ?? 6 }, (_, i) => {
    const period = start + i * o.cycle;
    const ovulation = period + o.cycle - luteal;
    return { period, periodEnd: period + (o.periodLength ?? 5) - 1, ovulation, fertileStart: ovulation - 5, fertileEnd: ovulation + 1, nextPeriod: period + o.cycle };
  });
}

/** Institute of Medicine (2009) pregnancy weight gain by pre-pregnancy BMI (kg) */
export const WEIGHT_GAIN = {
  underweight: { label: 'Underweight (BMI under 18.5)', total: [12.5, 18], weekly: [0.44, 0.58], twins: undefined },
  normal: { label: 'Healthy weight (BMI 18.5-24.9)', total: [11.5, 16], weekly: [0.35, 0.5], twins: [17, 25] },
  overweight: { label: 'Overweight (BMI 25-29.9)', total: [7, 11.5], weekly: [0.23, 0.33], twins: [14, 23] },
  obese: { label: 'Obese (BMI 30 or more)', total: [5, 9], weekly: [0.17, 0.27], twins: [11, 19] },
} as const;
export type WeightClass = keyof typeof WEIGHT_GAIN;
export const weightClass = (b: number): WeightClass => (b < 18.5 ? 'underweight' : b < 25 ? 'normal' : b < 30 ? 'overweight' : 'obese');

/** Recommended gain range by a given week: 0.5-2 kg in the first trimester, then the weekly rate */
export function gainByWeek(cls: WeightClass, week: number): [number, number] {
  const w = WEIGHT_GAIN[cls].weekly;
  if (week <= 13) return [(0.5 * week) / 13, (2 * week) / 13];
  return [0.5 + (week - 13) * w[0], 2 + (week - 13) * w[1]];
}
