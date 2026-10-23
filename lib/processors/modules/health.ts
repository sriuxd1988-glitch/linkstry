import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, bool } from '../define';
import {
  ACTIVITIES_MET,
  ACTIVITY,
  KCAL_PER_KG,
  MACRO_SPLITS,
  PREGNANCY_MILESTONES,
  PROTEIN_FOODS,
  PROTEIN_GOALS,
  REP_PERCENT,
  SLEEP_BY_AGE,
  SLEEP_CYCLE_MIN,
  WEIGHT_GAIN,
  bmi,
  bmiBodyFat,
  bodyFatCategory,
  caloriesBurned,
  cycleDates,
  dueDate,
  formatDay,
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
  weightForBmi,
  weightLossPlan,
  type DueDateMethod,
  type MacroPreset,
  type Sex,
  type Vo2Method,
} from '@/lib/health-math';

/**
 * Health, fitness and pregnancy calculators (Batch C5). Browser-side; nothing entered is sent anywhere.
 * Bodies can be entered in metric (kg, cm) or imperial (lb, ft + in); everything is worked out in metric.
 */

const LB = 0.45359237;
const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = 0, max = 1e6) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const date = (label: string) => z.string({ required_error: `Enter ${label}` }).regex(/^\d{4}-\d{2}-\d{2}$/, `Enter ${label}`);
const optDate = () => z.string().optional().default('');
const sexField = z.enum(['male', 'female']).optional().default('female');
const unitsField = z.enum(['metric', 'imperial']).optional().default('metric');
const fmt = (v: number, d = 1) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const kcal = (v: number) => `${Math.round(v).toLocaleString('en-IN')} kcal`;

/** Body inputs shared by many calculators */
const body = {
  units: unitsField,
  weightKg: opt(1, 500),
  heightCm: opt(50, 260),
  weightLb: opt(2, 1100),
  heightFt: opt(1, 8),
  heightIn: opt(0, 11.99),
};
type BodyInput = { units: 'metric' | 'imperial'; weightKg?: number; heightCm?: number; weightLb?: number; heightFt?: number; heightIn?: number };

function readBody(o: BodyInput, need: { weight?: boolean; height?: boolean } = { weight: true, height: true }) {
  const kg = o.units === 'metric' ? o.weightKg : o.weightLb !== undefined ? o.weightLb * LB : undefined;
  const cm = o.units === 'metric' ? o.heightCm : o.heightFt !== undefined ? (o.heightFt * 12 + (o.heightIn ?? 0)) * 2.54 : undefined;
  if (need.weight && !kg) throw new ToolError('Enter your weight', 'MISSING_INPUT');
  if (need.height && (!cm || cm < 50 || cm > 260)) throw new ToolError('Enter a realistic height', 'MISSING_INPUT');
  const w = (v: number, d = 1) => (o.units === 'metric' ? `${fmt(v, d)} kg` : `${fmt(v / LB, d)} lb`);
  const h = (v: number) => (o.units === 'metric' ? `${fmt(v, 0)} cm` : `${Math.floor(v / 2.54 / 12)} ft ${Math.round((v / 2.54) % 12)} in`);
  return { kg: kg ?? 0, cm: cm ?? 0, w, h };
}
/** Tape measurements are in cm (metric) or inches (imperial) */
const toCm = (units: string, v: number) => (units === 'metric' ? v : v * 2.54);
const lengthUnit = (units: string) => (units === 'metric' ? 'cm' : 'in');

const dueMethods = z.enum(['lmp', 'conception', 'ivf3', 'ivf5', 'ultrasound']);
const METHOD_LABEL: Record<DueDateMethod, string> = { lmp: 'first day of your last period', conception: 'conception date', ivf3: 'day-3 embryo transfer', ivf5: 'day-5 embryo transfer', ultrasound: 'ultrasound date' };
const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const ga = (weeks: number, days: number) => `${weeks} week${weeks === 1 ? '' : 's'}${days ? ` ${days} day${days === 1 ? '' : 's'}` : ''}`;

export const processors: ProcessorMap = {
  // ---------- Energy & diet ----------
  'bmr-calculator': defineProcessor(
    z.object({ sex: sexField, age: n(15, 100, 'your age'), ...body, bodyFat: opt(2, 70) }),
    (o) => {
      const b = readBody(o);
      const ms = mifflin(o.sex, b.kg, b.cm, o.age);
      const hb = harrisBenedict(o.sex, b.kg, b.cm, o.age);
      const km = o.bodyFat ? katchMcArdle(b.kg, o.bodyFat) : undefined;
      const main = km ?? ms;
      return {
        result: `BMR about ${kcal(main)} a day`,
        stats: { [km ? 'BMR (Katch-McArdle)' : 'BMR (Mifflin-St Jeor)']: `${kcal(main)} / day`, ...(km ? { 'Mifflin-St Jeor': kcal(ms) } : {}), 'Harris-Benedict': kcal(hb), 'Per hour at rest': kcal(main / 24) },
        steps: [
          `Mifflin-St Jeor = 10 × ${fmt(b.kg)} kg + 6.25 × ${fmt(b.cm)} cm − 5 × ${o.age} ${o.sex === 'male' ? '+ 5' : '− 161'} = ${kcal(ms)}`,
          `Harris-Benedict (revised) = ${kcal(hb)}`,
          ...(km ? [`Katch-McArdle = 370 + 21.6 × lean mass ${fmt(b.kg * (1 - o.bodyFat! / 100))} kg = ${kcal(km)}`] : []),
          'Multiply BMR by your activity level for the calories you burn in a day (TDEE)',
        ],
        table: table(['Activity level', 'Calories a day'], Object.values(ACTIVITY).map((a) => [a.label, kcal(main * a.factor)])),
        chart: { type: 'bar', labels: Object.values(ACTIVITY).map((a) => a.label.split(' (')[0]), series: [{ name: 'Calories a day', values: Object.values(ACTIVITY).map((a) => Math.round(main * a.factor)) }], format: 'number' },
        note: 'BMR is the energy your body uses at complete rest. Formulas are within about 10% for most people.',
      };
    }
  ),

  'macro-calculator': defineProcessor(
    z.object({ sex: sexField, age: n(15, 100, 'your age'), ...body, activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'athlete']).optional().default('moderate'), goal: z.enum(['lose', 'maintain', 'gain']).optional().default('maintain'), preset: z.enum(['balanced', 'high-protein', 'low-carb', 'keto']).optional().default('balanced') }),
    (o) => {
      const b = readBody(o);
      const tdee = mifflin(o.sex, b.kg, b.cm, o.age) * ACTIVITY[o.activity].factor;
      const calories = o.goal === 'lose' ? tdee - 500 : o.goal === 'gain' ? tdee + 300 : tdee;
      const split = MACRO_SPLITS[o.preset as MacroPreset];
      const g = macros(calories, split);
      return {
        result: `${kcal(calories)}: ${Math.round(g.protein)} g protein, ${Math.round(g.carbs)} g carbs, ${Math.round(g.fat)} g fat`,
        stats: { 'Daily calories': kcal(calories), Protein: `${Math.round(g.protein)} g`, Carbohydrates: `${Math.round(g.carbs)} g`, Fat: `${Math.round(g.fat)} g`, 'Protein per kg': `${fmt(g.protein / b.kg)} g/kg` },
        steps: [`Maintenance calories (TDEE) = Mifflin-St Jeor BMR × ${ACTIVITY[o.activity].factor} = ${kcal(tdee)}`, o.goal === 'lose' ? 'Goal: lose about 0.5 kg a week → 500 kcal less' : o.goal === 'gain' ? 'Goal: lean gain → 300 kcal more' : 'Goal: maintain weight', `${split.label} split ${split.protein}/${split.carbs}/${split.fat}: protein and carbs have 4 kcal per gram, fat 9`],
        table: table(['Meals a day', 'Protein', 'Carbs', 'Fat'], [3, 4, 5].map((m) => [m, `${Math.round(g.protein / m)} g`, `${Math.round(g.carbs / m)} g`, `${Math.round(g.fat / m)} g`])),
        chart: { type: 'donut', items: [{ label: 'Protein', value: g.protein * 4 }, { label: 'Carbs', value: g.carbs * 4 }, { label: 'Fat', value: g.fat * 9 }], format: 'number', center: { label: 'kcal', value: Math.round(calories).toLocaleString('en-IN') } },
      };
    }
  ),

  'calories-burned-calculator': defineProcessor(
    z.object({ activity: z.enum(Object.keys(ACTIVITIES_MET) as [string, ...string[]]).optional().default('walking-brisk'), units: unitsField, weightKg: opt(1, 500), weightLb: opt(2, 1100), minutes: n(1, 1440, 'the duration') }),
    (o) => {
      const b = readBody(o, { weight: true });
      const a = ACTIVITIES_MET[o.activity];
      const burned = caloriesBurned(a.met, b.kg, o.minutes);
      const compare = ['walking', 'running-10', 'cycling', 'swimming', 'skipping-rope', 'yoga'].filter((k) => k !== o.activity).slice(0, 5);
      return {
        result: `About ${kcal(burned)} in ${o.minutes} minutes`,
        stats: { 'Calories burned': kcal(burned), 'Per hour': kcal(caloriesBurned(a.met, b.kg, 60)), 'MET value': fmt(a.met), 'Equivalent fat': `${fmt((burned / KCAL_PER_KG) * 1000, 0)} g` },
        steps: [`Calories = MET × weight (kg) × hours`, `= ${a.met} × ${fmt(b.kg)} × ${fmt(o.minutes / 60, 2)} = ${kcal(burned)}`],
        table: table(['Activity', `${o.minutes} minutes`], [[a.label, kcal(burned)], ...compare.map((k) => [ACTIVITIES_MET[k].label, kcal(caloriesBurned(ACTIVITIES_MET[k].met, b.kg, o.minutes))])]),
        chart: { type: 'bar', labels: [a.label.split(' (')[0], ...compare.map((k) => ACTIVITIES_MET[k].label.split(' (')[0])], series: [{ name: 'kcal', values: [burned, ...compare.map((k) => caloriesBurned(ACTIVITIES_MET[k].met, b.kg, o.minutes))].map(Math.round) }], format: 'number' },
        note: 'MET values come from the Compendium of Physical Activities. Real burn varies with fitness, effort and terrain - fitness trackers often overestimate.',
      };
    }
  ),

  'weight-loss-calculator': defineProcessor(
    z.object({ sex: sexField, age: n(15, 100, 'your age'), ...body, goalKg: opt(1, 500), goalLb: opt(2, 1100), activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'athlete']).optional().default('light'), rate: z.enum(['0.25', '0.5', '0.75', '1']).optional().default('0.5'), start: optDate() }),
    (o) => {
      const b = readBody(o);
      const goal = o.units === 'metric' ? o.goalKg : o.goalLb !== undefined ? o.goalLb * LB : undefined;
      if (!goal) throw new ToolError('Enter your goal weight', 'MISSING_INPUT');
      if (Math.abs(goal - b.kg) < 0.1) throw new ToolError('Your goal is the same as your current weight', 'INVALID_INPUT');
      const rate = Number(o.rate);
      const p = weightLossPlan({ sex: o.sex, kg: b.kg, cm: b.cm, age: o.age, activity: o.activity, goalKg: goal, kgPerWeek: rate });
      const start = isoToDay(o.start || todayIso());
      const weeks = Math.ceil(p.weeks);
      const step = Math.max(1, Math.ceil(weeks / 12));
      const points = Array.from({ length: Math.floor(weeks / step) + 1 }, (_, i) => i * step).concat(weeks % step ? [weeks] : []);
      const at = (wk: number) => (p.losing ? Math.max(goal, b.kg - wk * rate) : Math.min(goal, b.kg + wk * rate));
      const goalBmi = bmi(goal, b.cm);
      return {
        result: `Eat about ${kcal(p.target)} a day to reach ${b.w(goal)} by ${formatDay(start + p.days)}`,
        stats: { 'Daily calorie target': kcal(p.target), 'Goal date': formatDay(start + p.days, true), 'Time needed': `${weeks} weeks`, 'Maintenance calories': kcal(p.tdee), [`Daily ${p.losing ? 'deficit' : 'surplus'}`]: kcal(p.dailyDelta), 'BMI at goal': fmt(goalBmi) },
        steps: [`Maintenance (TDEE) = BMR ${kcal(p.bmr)} × ${ACTIVITY[o.activity].factor} = ${kcal(p.tdee)}`, `${b.w(rate, 2)} a week × ${KCAL_PER_KG.toLocaleString('en-IN')} kcal per kg ÷ 7 days = ${kcal(p.dailyDelta)} a day`, `${p.losing ? 'Lose' : 'Gain'} ${b.w(Math.abs(b.kg - goal))} at ${b.w(rate, 2)} a week = ${fmt(p.weeks)} weeks`],
        table: table(['Week', 'Date', 'Weight'], points.map((wk) => [wk, formatDay(start + wk * 7), b.w(at(wk))])),
        chart: { type: 'line', labels: points.map(String), series: [{ name: 'Expected weight', values: points.map((wk) => Number((o.units === 'metric' ? at(wk) : at(wk) / LB).toFixed(1))) }], format: 'number', xTitle: 'Weeks' },
        note: p.tooLow
          ? `This target is below ${p.floor} kcal a day, which is hard to get enough nutrients from. Choose a slower rate or add activity - and speak to a doctor before very-low-calorie diets.`
          : goalBmi < 18.5
            ? 'Your goal weight is below a healthy BMI (18.5). Please talk to a doctor or dietitian.'
            : 'Weight loss usually slows over time as your body adapts - recalculate every few kilos. 0.5 kg a week is a safe, sustainable pace for most people.',
      };
    }
  ),

  // ---------- Body composition ----------
  'body-fat-calculator': defineProcessor(
    z.object({ method: z.enum(['navy', 'bmi']).optional().default('navy'), sex: sexField, age: opt(15, 100), ...body, neck: opt(10, 100), waist: opt(30, 250), hip: opt(30, 250) }),
    (o) => {
      const b = readBody(o, { weight: o.method === 'bmi' || !!(o.weightKg || o.weightLb), height: true });
      let pct: number;
      let how: string[];
      if (o.method === 'navy') {
        if (!o.neck || !o.waist || (o.sex === 'female' && !o.hip)) throw new ToolError(o.sex === 'female' ? 'Enter your neck, waist and hip measurements' : 'Enter your neck and waist measurements', 'MISSING_INPUT');
        const [neck, waist, hip] = [toCm(o.units, o.neck), toCm(o.units, o.waist), toCm(o.units, o.hip ?? 0)];
        if (waist - neck <= 0) throw new ToolError('Your waist must be larger than your neck', 'INVALID_INPUT');
        pct = navyBodyFat({ sex: o.sex, cm: b.cm, neck, waist, hip });
        how = [o.sex === 'male' ? `US Navy (men) = 495 ÷ (1.0324 − 0.19077 × log₁₀(waist − neck) + 0.15456 × log₁₀(height)) − 450` : `US Navy (women) = 495 ÷ (1.29579 − 0.35004 × log₁₀(waist + hip − neck) + 0.221 × log₁₀(height)) − 450`, `With ${fmt(waist)} cm waist, ${fmt(neck)} cm neck${o.sex === 'female' ? `, ${fmt(hip)} cm hip` : ''} and ${fmt(b.cm)} cm height: ${fmt(pct)}%`];
      } else {
        if (!o.age) throw new ToolError('Enter your age', 'MISSING_INPUT');
        const bm = bmi(b.kg, b.cm);
        pct = bmiBodyFat(o.sex, bm, o.age);
        how = [`BMI = ${fmt(bm)}`, `Deurenberg: 1.2 × BMI + 0.23 × age − 10.8 × (1 for men) − 5.4 = ${fmt(pct)}%`];
      }
      if (!(pct > 1 && pct < 70)) throw new ToolError('These measurements give an unrealistic result - check them', 'INVALID_INPUT');
      const cat = bodyFatCategory(o.sex, pct);
      const fatKg = b.kg ? (b.kg * pct) / 100 : undefined;
      const bands = o.sex === 'male' ? [2, 6, 14, 18, 25, 40] : [10, 14, 21, 25, 32, 50];
      return {
        result: `Body fat ${fmt(pct)}% - ${cat}`,
        stats: { 'Body fat': `${fmt(pct)}%`, Category: cat, ...(fatKg !== undefined ? { 'Fat mass': b.w(fatKg), 'Lean mass': b.w(b.kg - fatKg) } : {}) },
        steps: how,
        table: table(['Category', o.sex === 'male' ? 'Men' : 'Women'], [['Essential fat', `${bands[0]}-${bands[1] - 1}%`], ['Athletes', `${bands[1]}-${bands[2] - 1}%`], ['Fitness', `${bands[2]}-${bands[3] - 1}%`], ['Average', `${bands[3]}-${bands[4] - 1}%`], ['Obese', `${bands[4]}% and above`]]),
        chart: { type: 'scale', value: Math.min(pct, bands[5]), min: bands[0], max: bands[5], valueLabel: `${fmt(pct)}%`, bands: [{ label: 'Essential', from: bands[0], to: bands[1], tone: 'info' }, { label: 'Athletes', from: bands[1], to: bands[2], tone: 'good' }, { label: 'Fitness', from: bands[2], to: bands[3], tone: 'good' }, { label: 'Average', from: bands[3], to: bands[4], tone: 'warn' }, { label: 'Obese', from: bands[4], to: bands[5], tone: 'bad' }] },
        note: 'Tape and BMI methods are usually within 3-4% of lab measurements (DEXA). Measure at the same time of day each time to track changes.',
      };
    }
  ),

  'ideal-weight-calculator': defineProcessor(
    z.object({ sex: sexField, ...body }),
    (o) => {
      const b = readBody(o, { height: true });
      const f = idealWeights(o.sex, b.cm);
      const values = Object.values(f);
      const avg = values.reduce((s, v) => s + v, 0) / values.length;
      const [lo, hi, asianHi] = [weightForBmi(18.5, b.cm), weightForBmi(24.9, b.cm), weightForBmi(22.9, b.cm)];
      return {
        result: `Ideal weight about ${b.w(avg)} (healthy range ${b.w(lo)}-${b.w(hi)})`,
        stats: { 'Ideal weight (average of formulas)': b.w(avg), 'Healthy BMI range': `${b.w(lo)} - ${b.w(hi)}`, 'Healthy range for Asians (BMI 18.5-22.9)': `${b.w(lo)} - ${b.w(asianHi)}`, ...(b.kg ? { 'Your weight': b.w(b.kg) } : {}) },
        steps: [`Height ${b.h(b.cm)} = ${fmt(Math.max(0, b.cm / 2.54 - 60))} inches over 5 feet`, ...Object.entries(f).map(([k, v]) => `${k}: ${b.w(v)}`), `BMI 18.5-24.9 at your height: ${b.w(lo)} to ${b.w(hi)}`],
        table: table(['Formula', 'Ideal weight'], Object.entries(f).map(([k, v]) => [k, b.w(v)])),
        chart: { type: 'bar', labels: Object.keys(f), series: [{ name: 'Ideal weight', values: values.map((v) => Number((o.units === 'metric' ? v : v / LB).toFixed(1))) }], format: 'number' },
        note: 'Formulas were designed for medicine dosing, not fitness - a healthy BMI range is a better target. Muscular people can be healthy above these numbers. The formulas are least accurate under 5 feet.',
      };
    }
  ),

  'lean-body-mass-calculator': defineProcessor(
    z.object({ sex: sexField, ...body, bodyFat: opt(2, 70) }),
    (o) => {
      const b = readBody(o);
      const f = leanBodyMass(o.sex, b.kg, b.cm);
      const measured = o.bodyFat ? b.kg * (1 - o.bodyFat / 100) : undefined;
      const main = measured ?? f.Boer;
      return {
        result: `Lean body mass ${b.w(main)}`,
        stats: { [measured ? 'Lean mass (from body fat %)' : 'Lean body mass (Boer)']: b.w(main), 'Body fat (implied)': `${fmt(((b.kg - main) * 100) / b.kg)}%`, 'Fat mass': b.w(b.kg - main), ...(measured ? { 'Boer formula': b.w(f.Boer) } : {}) },
        steps: [...Object.entries(f).map(([k, v]) => `${k}: ${b.w(v)}`), ...(measured ? [`From body fat: ${b.w(b.kg)} × (1 − ${o.bodyFat}%) = ${b.w(measured)}`] : [])],
        table: table(['Method', 'Lean mass', 'Body fat'], [...Object.entries(f).map(([k, v]) => [k, b.w(v), `${fmt(((b.kg - v) * 100) / b.kg)}%`]), ...(measured ? [['Your body fat %', b.w(measured), `${o.bodyFat}%`]] : [])]),
        chart: { type: 'donut', items: [{ label: 'Lean mass', value: main }, { label: 'Fat mass', value: Math.max(0, b.kg - main) }], format: 'number' },
        note: 'Lean body mass is everything except fat: muscle, bone, organs and water. Formulas work best for average builds; a measured body fat % is more accurate.',
      };
    }
  ),

  'waist-to-hip-ratio-calculator': defineProcessor(
    z.object({ sex: sexField, units: unitsField, waist: n(20, 250, 'your waist'), hip: n(20, 250, 'your hips'), height: opt(20, 300) }),
    (o) => {
      const u = lengthUnit(o.units);
      const r = waistRatios({ sex: o.sex, waist: toCm(o.units, o.waist), hip: toCm(o.units, o.hip), cm: o.height ? toCm(o.units, o.height) : undefined });
      const risk = r.whr < r.limit - 0.05 ? 'Low' : r.whr < r.limit ? 'Moderate' : 'High';
      return {
        result: `Waist-to-hip ratio ${r.whr.toFixed(2)} - ${risk.toLowerCase()} risk`,
        stats: { 'Waist-to-hip ratio': r.whr.toFixed(2), 'Health risk': risk, ...(r.whtr !== undefined ? { 'Waist-to-height ratio': r.whtr.toFixed(2) } : {}), 'WHO limit': `${r.limit.toFixed(2)} for ${o.sex === 'male' ? 'men' : 'women'}` },
        steps: [`Ratio = waist ÷ hips = ${o.waist} ${u} ÷ ${o.hip} ${u} = ${r.whr.toFixed(2)}`, ...(r.whtr !== undefined ? [`Waist ÷ height = ${r.whtr.toFixed(2)} (keep it under 0.5)`] : []), `Waist ${fmt(toCm(o.units, o.waist))} cm: ${r.highWaistAsian ? 'above' : 'within'} the Asian cut-off of ${o.sex === 'male' ? 90 : 80} cm`],
        chart: { type: 'scale', value: Math.min(Math.max(r.whr, 0.6), 1.2), min: 0.6, max: 1.2, valueLabel: r.whr.toFixed(2), bands: [{ label: 'Low', from: 0.6, to: r.limit - 0.05, tone: 'good' }, { label: 'Moderate', from: r.limit - 0.05, to: r.limit, tone: 'warn' }, { label: 'High', from: r.limit, to: 1.2, tone: 'bad' }] },
        note: 'Belly fat is linked to heart disease and diabetes even at a normal BMI. Measure your waist at the midpoint between the lowest rib and the hip bone, and your hips at the widest point.',
      };
    }
  ),

  // ---------- Fitness ----------
  'one-rep-max-calculator': defineProcessor(
    z.object({ weight: n(1, 2000, 'the weight lifted'), reps: n(1, 12, 'the reps'), unit: z.enum(['kg', 'lb']).optional().default('kg') }),
    (o) => {
      const reps = Math.round(o.reps);
      const f = oneRepMax(o.weight, reps);
      const avg = Object.values(f).reduce((s, v) => s + v, 0) / 4;
      const u = o.unit;
      return {
        result: `Estimated one-rep max ${fmt(avg)} ${u}`,
        stats: { 'One-rep max (average)': `${fmt(avg)} ${u}`, Epley: `${fmt(f.Epley)} ${u}`, Brzycki: `${fmt(f.Brzycki)} ${u}`, Lombardi: `${fmt(f.Lombardi)} ${u}`, "O'Conner": `${fmt(f.OConner)} ${u}` },
        steps: [`Epley = ${o.weight} × (1 + ${reps} ÷ 30) = ${fmt(f.Epley)}`, `Brzycki = ${o.weight} × 36 ÷ (37 − ${reps}) = ${fmt(f.Brzycki)}`, `Average of four formulas = ${fmt(avg)} ${u}`],
        table: table(['Reps', '% of 1RM', 'Weight'], REP_PERCENT.map((p, i) => [i + 1, `${p}%`, `${fmt((avg * p) / 100)} ${u}`])),
        chart: { type: 'bar', labels: REP_PERCENT.map((_, i) => `${i + 1}`), series: [{ name: 'Weight for reps', values: REP_PERCENT.map((p) => Number(((avg * p) / 100).toFixed(1))) }], format: 'number', xTitle: 'Reps' },
        note: 'Estimates are most accurate from sets of 3-6 reps. Test a true one-rep max only with a spotter and a proper warm-up.',
      };
    }
  ),

  'target-heart-rate-calculator': defineProcessor(
    z.object({ age: n(10, 100, 'your age'), resting: opt(30, 120), formula: z.enum(['fox', 'tanaka']).optional().default('fox') }),
    (o) => {
      const hr = heartRateZones({ age: o.age, resting: o.resting, formula: o.formula });
      const bpm = (v: number) => `${Math.round(v)} bpm`;
      const z2 = hr.zones[1];
      const z3 = hr.zones[2];
      return {
        result: `Target ${Math.round(z2.low)}-${Math.round(z3.high)} bpm for moderate exercise`,
        stats: { 'Moderate exercise target (60-80%)': `${Math.round(z2.low)}-${Math.round(z3.high)} bpm`, 'Maximum heart rate': bpm(hr.max), ...(hr.reserve !== undefined ? { 'Heart rate reserve': bpm(hr.reserve) } : {}), 'Vigorous (80-90%)': `${Math.round(hr.zones[3].low)}-${Math.round(hr.zones[3].high)} bpm` },
        steps: [o.formula === 'tanaka' ? `Max heart rate (Tanaka) = 208 − 0.7 × ${o.age} = ${bpm(hr.max)}` : `Max heart rate = 220 − ${o.age} = ${bpm(hr.max)}`, o.resting ? `Karvonen: target = (max − resting ${o.resting}) × intensity + resting` : 'Target = max heart rate × intensity (add your resting heart rate for the more accurate Karvonen method)'],
        table: table(['Zone', 'Intensity', 'Heart rate'], hr.zones.map((z) => [`${z.zone}: ${z.name}`, `${z.from}-${z.to}%`, `${Math.round(z.low)}-${Math.round(z.high)} bpm`])),
        chart: { type: 'bar', labels: hr.zones.map((z) => `Zone ${z.zone}`), series: [{ name: 'Upper limit (bpm)', values: hr.zones.map((z) => Math.round(z.high)) }], format: 'number' },
        note: 'Formulas can be 10-12 bpm off for any one person. If you take heart-rate-lowering medicine (like beta blockers) or have a heart condition, ask your doctor for your targets.',
      };
    }
  ),

  'vo2-max-calculator': defineProcessor(
    z.object({ method: z.enum(['heart-rate', 'cooper', 'mile-run']).optional().default('heart-rate'), age: opt(10, 100), maxHr: opt(100, 230), restHr: opt(30, 120), metres: opt(500, 6000), minutes: opt(5, 40), sex: sexField }),
    (o) => {
      let v: number;
      let how: string;
      if (o.method === 'heart-rate') {
        const max = o.maxHr ?? (o.age ? 220 - o.age : undefined);
        if (!max || !o.restHr) throw new ToolError('Enter your resting heart rate and your age or maximum heart rate', 'MISSING_INPUT');
        v = vo2Max({ method: 'heart-rate', maxHr: max, restHr: o.restHr });
        how = `Uth method: 15.3 × max HR ${max} ÷ resting HR ${o.restHr} = ${fmt(v)}`;
      } else if (o.method === 'cooper') {
        if (!o.metres) throw new ToolError('Enter the distance covered in 12 minutes', 'MISSING_INPUT');
        v = vo2Max({ method: 'cooper', metres: o.metres });
        how = `Cooper test: (${o.metres} m − 504.9) ÷ 44.73 = ${fmt(v)}`;
      } else {
        if (!o.minutes) throw new ToolError('Enter your 1.5-mile (2.4 km) run time', 'MISSING_INPUT');
        v = vo2Max({ method: 'mile-run', minutes: o.minutes });
        how = `1.5-mile run: 3.5 + 483 ÷ ${o.minutes} min = ${fmt(v)}`;
      }
      if (!(v > 10 && v < 95)) throw new ToolError('These numbers give an unrealistic result - check them', 'INVALID_INPUT');
      const m = o.sex === 'male';
      const bands = m ? [25, 35, 43, 52] : [22, 29, 36, 45];
      const level = v < bands[0] ? 'Poor' : v < bands[1] ? 'Below average' : v < bands[2] ? 'Average' : v < bands[3] ? 'Good' : 'Excellent';
      return {
        result: `VO₂ max about ${fmt(v)} ml/kg/min - ${level.toLowerCase()}`,
        stats: { 'VO₂ max': `${fmt(v)} ml/kg/min`, 'Fitness level (adults 20-50)': level },
        steps: [how],
        table: table(['Level', m ? 'Men' : 'Women'], [['Poor', `under ${bands[0]}`], ['Below average', `${bands[0]}-${bands[1] - 1}`], ['Average', `${bands[1]}-${bands[2] - 1}`], ['Good', `${bands[2]}-${bands[3] - 1}`], ['Excellent', `${bands[3]}+`]]),
        chart: { type: 'scale', value: Math.min(v, 70), min: 15, max: 70, valueLabel: fmt(v), bands: [{ label: 'Poor', from: 15, to: bands[0], tone: 'bad' }, { label: 'Below avg', from: bands[0], to: bands[1], tone: 'warn' }, { label: 'Average', from: bands[1], to: bands[2], tone: 'info' }, { label: 'Good', from: bands[2], to: bands[3], tone: 'good' }, { label: 'Excellent', from: bands[3], to: 70, tone: 'good' }] },
        note: 'Field tests estimate VO₂ max to within about 10%; a lab treadmill test measures it directly. VO₂ max naturally falls about 10% per decade after 30 - the levels above are a rough guide for adults aged 20-50.',
      };
    }
  ),

  'sleep-calculator': defineProcessor(
    z.object({ mode: z.enum(['wake', 'bed']).optional().default('wake'), time: z.string().regex(/^\d{1,2}:\d{2}$/, 'Enter a time'), fallAsleep: opt(0, 120) }),
    (o) => {
      const fall = o.fallAsleep ?? 15;
      const t = sleepTimes({ mode: o.mode as 'wake' | 'bed', time: o.time, fallAsleep: fall });
      const [best, second] = t;
      const label = o.mode === 'wake' ? 'Go to bed at' : 'Wake up at';
      return {
        result: `${label} ${best.time} or ${second.time}`,
        stats: { [`${label} (6 cycles, 9 h)`]: best.time, '5 cycles (7.5 h)': second.time, '4 cycles (6 h)': t[2].time, 'Time to fall asleep': `${fall} minutes` },
        steps: [`Sleep runs in cycles of about ${SLEEP_CYCLE_MIN} minutes; waking at the end of a cycle feels easier`, o.mode === 'wake' ? `Count back from ${o.time}: cycles × 90 minutes + ${fall} minutes to fall asleep` : `Count forward from ${o.time}: ${fall} minutes to fall asleep + cycles × 90 minutes`],
        table: table(['Cycles', 'Sleep', o.mode === 'wake' ? 'Bedtime' : 'Wake-up time'], t.map((r) => [r.cycles, `${r.hours} hours`, r.time])),
        note: `Most adults need 7-9 hours - 5 or 6 cycles. Recommended sleep by age: ${SLEEP_BY_AGE.map(([a, h]) => `${a.split(' (')[0].toLowerCase()} ${h}`).join('; ')}.`,
      };
    }
  ),

  'water-intake-calculator': defineProcessor(
    z.object({ units: unitsField, weightKg: opt(1, 500), weightLb: opt(2, 1100), exerciseMin: opt(0, 600), hot: bool(false), status: z.enum(['none', 'pregnant', 'breastfeeding']).optional().default('none') }),
    (o) => {
      const b = readBody(o, { weight: true });
      const w = waterIntake({ kg: b.kg, exerciseMin: o.exerciseMin ?? 0, hot: o.hot, status: o.status });
      const l = (ml: number) => `${fmt(ml / 1000)} L`;
      return {
        result: `Drink about ${l(w.total)} a day`,
        stats: { 'Daily water': l(w.total), Glasses: `${Math.round(w.total / 250)} glasses (250 ml)`, 'In fluid ounces': `${fmt(w.total / 29.5735, 0)} fl oz` },
        steps: [`Base: ${fmt(b.kg)} kg × 35 ml = ${l(w.base)}`, ...(w.exercise ? [`Exercise: ${o.exerciseMin} min ÷ 30 × 350 ml = ${l(w.exercise)}`] : []), ...(w.heat ? [`Hot weather: + ${l(w.heat)}`] : []), ...(w.extra ? [`${o.status === 'pregnant' ? 'Pregnancy' : 'Breastfeeding'}: + ${l(w.extra)}`] : []), `Total = ${l(w.total)}`],
        chart: { type: 'donut', items: [{ label: 'Base need', value: w.base }, { label: 'Exercise', value: w.exercise }, { label: 'Heat', value: w.heat }, { label: o.status === 'breastfeeding' ? 'Breastfeeding' : 'Pregnancy', value: w.extra }].filter((i) => i.value > 0), format: 'number' },
        note: 'About 20% of daily water comes from food, so you may need to drink a little less than this. Pale yellow urine is a good sign you are drinking enough. People with kidney or heart conditions should follow their doctor\'s advice.',
      };
    }
  ),

  'protein-calculator': defineProcessor(
    z.object({ units: unitsField, weightKg: opt(1, 500), weightLb: opt(2, 1100), goal: z.enum(['sedentary', 'active', 'muscle', 'fat-loss', 'older', 'pregnant']).optional().default('active'), meals: opt(1, 8) }),
    (o) => {
      const b = readBody(o, { weight: true });
      const g = PROTEIN_GOALS[o.goal];
      const [lo, hi] = [g.low * b.kg, g.high * b.kg];
      const meals = Math.round(o.meals ?? 4);
      return {
        result: `Aim for ${Math.round(lo)}-${Math.round(hi)} g of protein a day`,
        stats: { 'Daily protein': `${Math.round(lo)}-${Math.round(hi)} g`, 'Per kg of body weight': `${g.low}-${g.high} g`, [`Per meal (${meals} meals)`]: `${Math.round(lo / meals)}-${Math.round(hi / meals)} g`, 'Calories from protein': `${Math.round(lo * 4)}-${Math.round(hi * 4)} kcal` },
        steps: [`${g.label}: ${g.low}-${g.high} g per kg`, `${fmt(b.kg)} kg × ${g.low} = ${Math.round(lo)} g; × ${g.high} = ${Math.round(hi)} g`],
        table: table(['Food (approximate)', 'Protein', `Servings for ${Math.round(lo)} g`], PROTEIN_FOODS.map(([f, p]) => [f, `${p} g`, fmt(lo / p)])),
        chart: { type: 'bar', labels: ['Minimum', 'Upper'], series: [{ name: 'Grams a day', values: [Math.round(lo), Math.round(hi)] }], format: 'number' },
        note: 'The ICMR-NIN recommendation for healthy Indian adults is about 0.8 g per kg; active people and those building muscle benefit from more. People with kidney disease should ask their doctor before eating more protein.',
      };
    }
  ),

  // ---------- Pregnancy & cycles ----------
  'due-date-calculator': defineProcessor(
    z.object({ method: dueMethods.optional().default('lmp'), date: date('the date'), cycle: opt(20, 45), weeks: opt(0, 42), days: opt(0, 6), asOf: optDate() }),
    (o) => {
      const due = dueDate({ method: o.method as DueDateMethod, date: o.date, cycle: o.cycle, weeks: o.weeks, days: o.days });
      const now = isoToDay(o.asOf || todayIso());
      const g = gestation(due, now);
      const lmp = due - 280;
      if (g.ga < 0) throw new ToolError('That date is in the future - enter the date it actually happened', 'INVALID_DATE');
      const rule: Record<DueDateMethod, string> = { lmp: `LMP + 280 days${o.cycle && o.cycle !== 28 ? ` + ${o.cycle - 28} days for a ${o.cycle}-day cycle` : ''}`, conception: 'Conception + 266 days', ivf3: 'Day-3 transfer + 263 days', ivf5: 'Day-5 transfer + 261 days', ultrasound: `Scan date + (280 days − ${ga(o.weeks ?? 0, o.days ?? 0)})` };
      return {
        result: `Due date ${formatDay(due, true)}`,
        stats: {
          'Estimated due date': formatDay(due, true),
          ...(g.ga <= 300 ? { 'How far along today': ga(g.weeks, g.days), Trimester: `${g.trimester}${g.trimester === 1 ? 'st' : g.trimester === 2 ? 'nd' : 'rd'}`, 'Days to go': g.daysLeft > 0 ? `${g.daysLeft} days` : 'Due date has passed' } : {}),
          'Likely birth window (37-42 weeks)': `${formatDay(lmp + 259)} - ${formatDay(lmp + 294)}`,
        },
        steps: [`From the ${METHOD_LABEL[o.method as DueDateMethod]} (${formatDay(isoToDay(o.date))})`, `${rule[o.method as DueDateMethod]} = ${formatDay(due)}`, `Pregnancy is counted from the first day of the last period - about 2 weeks before conception`],
        table: table(['Week', 'Date', 'Milestone'], PREGNANCY_MILESTONES.map(([w, label]) => [w, formatDay(lmp + w * 7), label])),
        chart: { type: 'scale', value: Math.min(Math.max(g.ga / 7, 0), 42), min: 0, max: 42, valueLabel: `${g.weeks}w ${g.days}d`, bands: [{ label: '1st trimester', from: 0, to: 14, tone: 'info' }, { label: '2nd trimester', from: 14, to: 28, tone: 'good' }, { label: '3rd trimester', from: 28, to: 42, tone: 'warn' }] },
        note: 'Only about 4% of babies arrive on their due date; most come between 37 and 42 weeks. Your doctor may adjust the date after an early ultrasound.',
      };
    }
  ),

  'pregnancy-week-calculator': defineProcessor(
    z.object({ method: z.enum(['lmp', 'due']).optional().default('lmp'), date: date('the date'), asOf: optDate() }),
    (o) => {
      const due = o.method === 'due' ? isoToDay(o.date) : isoToDay(o.date) + 280;
      const on = isoToDay(o.asOf || todayIso());
      const g = gestation(due, on);
      if (g.ga < 0) throw new ToolError('That is before the pregnancy started - check the dates', 'INVALID_DATE');
      if (g.ga > 44 * 7) throw new ToolError('That is more than 44 weeks - check the dates', 'INVALID_DATE');
      const month = Math.min(9, Math.floor(g.ga / 30.4) + 1);
      const next = PREGNANCY_MILESTONES.find(([w]) => w * 7 > g.ga);
      return {
        result: `${ga(g.weeks, g.days)} pregnant`,
        stats: { 'How far along': ga(g.weeks, g.days), Trimester: `${g.trimester}${g.trimester === 1 ? 'st' : g.trimester === 2 ? 'nd' : 'rd'}`, Month: `Month ${month}`, 'Due date': formatDay(due, true), 'Days to go': g.daysLeft > 0 ? `${g.daysLeft} days (${Math.floor(g.daysLeft / 7)} weeks ${g.daysLeft % 7} days)` : 'Due date has passed', Progress: `${fmt(g.pct, 0)}%` },
        steps: [`Gestational age = 280 days − days until the due date = ${g.ga} days = ${ga(g.weeks, g.days)}`, ...(next ? [`Next milestone at ${next[0]} weeks (${formatDay(due - 280 + next[0] * 7)}): ${next[1]}`] : [])],
        table: table(['Week', 'Date', 'Milestone'], PREGNANCY_MILESTONES.map(([w, label]) => [w, formatDay(due - 280 + w * 7), label])),
        chart: { type: 'scale', value: Math.min(g.ga / 7, 42), min: 0, max: 42, valueLabel: `${g.weeks}w ${g.days}d`, bands: [{ label: '1st trimester', from: 0, to: 14, tone: 'info' }, { label: '2nd trimester', from: 14, to: 28, tone: 'good' }, { label: '3rd trimester', from: 28, to: 42, tone: 'warn' }] },
      };
    }
  ),

  'ovulation-calculator': defineProcessor(
    z.object({ lmp: date('the first day of your last period'), cycle: n(20, 45, 'your cycle length'), luteal: opt(9, 18) }),
    (o) => {
      const c = cycleDates({ lmp: o.lmp, cycle: o.cycle, luteal: o.luteal ?? 14, count: 6 });
      const [first] = c;
      return {
        result: `Most fertile ${formatDay(first.fertileStart)} - ${formatDay(first.fertileEnd)}`,
        stats: { 'Ovulation day': formatDay(first.ovulation, true), 'Fertile window': `${formatDay(first.fertileStart)} - ${formatDay(first.fertileEnd)}`, 'Next period': formatDay(first.nextPeriod, true), 'Pregnancy test from': formatDay(first.nextPeriod, true) },
        steps: [`Ovulation ≈ next period − ${o.luteal ?? 14} days (luteal phase) = day ${o.cycle - (o.luteal ?? 14)} of your cycle`, 'Sperm survive up to 5 days and the egg about 1 day, so the fertile window is 5 days before ovulation to 1 day after', 'The 2 days before ovulation have the highest chance of pregnancy'],
        table: table(['Cycle', 'Period starts', 'Fertile window', 'Ovulation'], c.map((r, i) => [i + 1, formatDay(r.period), `${formatDay(r.fertileStart)} - ${formatDay(r.fertileEnd)}`, formatDay(r.ovulation)])),
        note: 'Cycles vary from month to month, so these are estimates. Ovulation test kits, basal body temperature and cervical mucus give a more precise picture. This calculator is not a method of contraception.',
      };
    }
  ),

  'conception-calculator': defineProcessor(
    z.object({ method: z.enum(['due', 'lmp', 'birth']).optional().default('due'), date: date('the date'), cycle: opt(20, 45) }),
    (o) => {
      const d = isoToDay(o.date);
      const cycle = o.cycle ?? 28;
      const conception = o.method === 'lmp' ? d + cycle - 14 : d - 266;
      const lmp = conception - (cycle - 14);
      return {
        result: `Conception most likely around ${formatDay(conception)}`,
        stats: { 'Most likely conception date': formatDay(conception, true), 'Possible range': `${formatDay(conception - 5)} - ${formatDay(conception + 1)}`, 'Intercourse most likely between': `${formatDay(conception - 5)} - ${formatDay(conception)}`, [o.method === 'due' ? 'Last period started about' : 'Due date']: o.method === 'due' ? formatDay(lmp) : formatDay(lmp + 280 + (cycle - 28)) },
        steps: [o.method === 'lmp' ? `Conception ≈ ovulation = LMP + (cycle ${cycle} − 14) days` : `Conception ≈ ${o.method === 'birth' ? 'birth' : 'due'} date − 266 days (38 weeks)`, 'Sperm can live up to 5 days, so conception can follow intercourse by several days'],
        note: o.method === 'birth' ? 'Babies are born anywhere from 37 to 42 weeks, so a birth date only narrows conception to a range of about 5 weeks.' : 'This is an estimate - an early ultrasound dates a pregnancy most accurately.',
      };
    }
  ),

  'period-calculator': defineProcessor(
    z.object({ lmp: date('the first day of your last period'), cycle: n(20, 45, 'your cycle length'), periodLength: opt(1, 10) }),
    (o) => {
      const len = Math.round(o.periodLength ?? 5);
      const c = cycleDates({ lmp: o.lmp, cycle: o.cycle, periodLength: len, count: 7 });
      const today = isoToDay(todayIso());
      const next = c.find((r) => r.period > today) ?? c[1];
      return {
        result: `Next period around ${formatDay(next.period, true)}`,
        stats: { 'Next period': formatDay(next.period, true), 'Expected to end': formatDay(next.periodEnd), 'Days away': next.period > today ? `${next.period - today} days` : '-', 'Fertile window before it': `${formatDay(next.fertileStart - o.cycle)} - ${formatDay(next.fertileEnd - o.cycle)}` },
        steps: [`Each period starts ${o.cycle} days after the last one began`, `It lasts about ${len} days; ovulation is about 14 days before the next period`],
        table: table(['Period', 'Starts', 'Ends', 'Fertile window', 'Ovulation'], c.slice(1).map((r, i) => [i + 1, formatDay(r.period), formatDay(r.periodEnd), `${formatDay(r.fertileStart)} - ${formatDay(r.fertileEnd)}`, formatDay(r.ovulation)])),
        note: 'Cycles of 21-35 days are normal and can vary by a few days. Talk to a doctor if your cycle is often outside this range, very irregular, or periods stop.',
      };
    }
  ),

  'pregnancy-weight-gain-calculator': defineProcessor(
    z.object({ units: unitsField, weightKg: opt(1, 500), weightLb: opt(2, 1100), heightCm: opt(50, 260), heightFt: opt(1, 8), heightIn: opt(0, 11.99), week: n(1, 42, 'the week of pregnancy'), currentKg: opt(1, 500), currentLb: opt(2, 1100), twins: bool(false) }),
    (o) => {
      const b = readBody(o);
      const pre = bmi(b.kg, b.cm);
      const cls = weightClass(pre);
      const guide = WEIGHT_GAIN[cls];
      const total = o.twins ? guide.twins : guide.total;
      if (!total) throw new ToolError('There is no guideline for twins with an underweight starting BMI - please ask your doctor', 'NO_GUIDELINE');
      const week = Math.round(o.week);
      const [lo, hi] = o.twins ? [(total[0] * week) / 40, (total[1] * week) / 40] : gainByWeek(cls, week);
      const current = o.units === 'metric' ? o.currentKg : o.currentLb !== undefined ? o.currentLb * LB : undefined;
      const gained = current !== undefined ? current - b.kg : undefined;
      const status = gained === undefined ? undefined : gained < lo ? 'Below the recommended range' : gained > hi ? 'Above the recommended range' : 'Within the recommended range';
      const weeks = [0, 4, 8, 13, 16, 20, 24, 28, 32, 36, 40];
      const range = (w: number): [number, number] => (o.twins ? [(total[0] * w) / 40, (total[1] * w) / 40] : gainByWeek(cls, w));
      return {
        result: `Recommended gain by week ${week}: ${b.w(lo)}-${b.w(hi)}`,
        stats: { [`Recommended gain by week ${week}`]: `${b.w(lo)} - ${b.w(hi)}`, 'Total for the pregnancy': `${b.w(total[0])} - ${b.w(total[1])}`, 'Pre-pregnancy BMI': `${fmt(pre)} (${guide.label.split(' (')[0]})`, ...(gained !== undefined ? { 'Gained so far': b.w(gained), Status: status! } : {}), ...(!o.twins ? { 'Weekly gain after week 13': `${b.w(guide.weekly[0], 2)} - ${b.w(guide.weekly[1], 2)}` } : {}) },
        steps: [`Pre-pregnancy BMI = ${fmt(b.kg)} kg ÷ (${fmt(b.cm / 100, 2)} m)² = ${fmt(pre)} → ${guide.label}`, o.twins ? `Twins: ${b.w(total[0])}-${b.w(total[1])} over 40 weeks` : `First trimester: 0.5-2 kg in total; then ${guide.weekly[0]}-${guide.weekly[1]} kg a week`],
        table: table(['Week', 'Recommended gain', `Weight (from ${b.w(b.kg)})`], weeks.map((w) => { const [a, z] = range(w); return [w, `${b.w(a)} - ${b.w(z)}`, `${b.w(b.kg + a)} - ${b.w(b.kg + z)}`]; })),
        chart: { type: 'line', labels: weeks.map(String), series: [{ name: 'Upper', values: weeks.map((w) => Number((o.units === 'metric' ? range(w)[1] : range(w)[1] / LB).toFixed(1))) }, { name: 'Lower', values: weeks.map((w) => Number((o.units === 'metric' ? range(w)[0] : range(w)[0] / LB).toFixed(1))) }], format: 'number', xTitle: 'Week of pregnancy' },
        note: 'Guidance from the US Institute of Medicine (2009), widely used in India. Your doctor may recommend different targets - follow their advice.',
      };
    }
  ),
};
