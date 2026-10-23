import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText } from '../define';
import { ACTIVITY, mifflin } from '@/lib/health-math';
import {
  CREATININE_UMOL_PER_MGDL,
  DENSITIES,
  alcoholGrams,
  bsa,
  ckdStage,
  cockcroftGault,
  egfrCkdEpi2021,
  midParentalHeight,
  molarMass,
  schwartz,
  sdt,
  widmark,
  type Sex,
} from '@/lib/science-math';

/**
 * Health and science calculators from the calculator.net comparison (Batch N4). Browser-side.
 */

const LB = 0.45359237;
const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = 0, max = 1e15) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const sexField = z.enum(['male', 'female']).optional().default('female');
const fmt = (v: number, d = 2) => Number(v.toFixed(d)).toLocaleString('en-IN', { maximumFractionDigits: d });
const sig = (v: number, s = 6) => (v === 0 ? '0' : Math.abs(v) >= 1e6 || Math.abs(v) < 1e-4 ? v.toExponential(s - 1) : Number(v.toPrecision(s)).toLocaleString('en-US', { maximumFractionDigits: 10 }));
const MEDICAL = 'An estimate for general information, not medical advice - your doctor interprets results with your full history.';

/** Body measurements in metric (kg, cm) or imperial (lb, ft + in) */
const body = { units: z.enum(['metric', 'imperial']).optional().default('metric'), weightKg: opt(1, 500), heightCm: opt(30, 260), weightLb: opt(2, 1100), heightFt: opt(1, 8), heightIn: opt(0, 11.99) };
function readBody(o: { units: string; weightKg?: number; heightCm?: number; weightLb?: number; heightFt?: number; heightIn?: number }, need: { weight?: boolean; height?: boolean } = { weight: true, height: true }) {
  const kg = o.units === 'metric' ? o.weightKg : o.weightLb !== undefined ? o.weightLb * LB : undefined;
  const cm = o.units === 'metric' ? o.heightCm : o.heightFt !== undefined ? (o.heightFt * 12 + (o.heightIn ?? 0)) * 2.54 : undefined;
  if (need.weight && !kg) throw new ToolError('Enter your weight', 'MISSING_INPUT');
  if (need.height && !cm) throw new ToolError('Enter your height', 'MISSING_INPUT');
  return { kg: kg ?? 0, cm: cm ?? 0 };
}
const energy = { sex: sexField, age: n(15, 100, 'your age'), ...body, activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'athlete']).optional().default('moderate'), goal: z.enum(['maintain', 'lose', 'gain']).optional().default('maintain') };
function dailyCalories(o: { sex: Sex; age: number; activity: string; goal: string } & Parameters<typeof readBody>[0]) {
  const b = readBody(o);
  const tdee = mifflin(o.sex, b.kg, b.cm, o.age) * ACTIVITY[o.activity].factor;
  return { tdee, calories: o.goal === 'lose' ? tdee - 500 : o.goal === 'gain' ? tdee + 300 : tdee, kg: b.kg };
}

export const processors: ProcessorMap = {
  // ---------- Nutrition ----------
  'carbohydrate-calculator': defineProcessor(z.object(energy), (o) => {
    const c = dailyCalories(o);
    const g = (pct: number) => (c.calories * pct) / 100 / 4;
    return {
      result: `${Math.round(g(45))}-${Math.round(g(65))} g of carbohydrate a day`,
      stats: { 'Carbs a day (45-65% of calories)': `${Math.round(g(45))} - ${Math.round(g(65))} g`, 'Daily calories': `${Math.round(c.calories).toLocaleString('en-IN')} kcal`, 'Middle of the range (55%)': `${Math.round(g(55))} g`, 'Per meal (3 meals)': `${Math.round(g(45) / 3)} - ${Math.round(g(65) / 3)} g`, 'Added sugar limit (under 5%)': `${Math.round(g(5))} g` },
      steps: [`Daily calories = Mifflin-St Jeor BMR × ${ACTIVITY[o.activity].factor}${o.goal === 'lose' ? ' − 500' : o.goal === 'gain' ? ' + 300' : ''} = ${Math.round(c.calories)} kcal`, 'Carbohydrates have 4 kcal per gram', `45% of calories = ${Math.round(g(45))} g; 65% = ${Math.round(g(65))} g`],
      table: table(['Diet style', 'Share of calories', 'Carbs a day'], [['Typical (high carb)', '60%', `${Math.round(g(60))} g`], ['Balanced', '50%', `${Math.round(g(50))} g`], ['Moderate low carb', '30%', `${Math.round(g(30))} g`], ['Low carb', '20%', `${Math.round(g(20))} g`], ['Ketogenic', 'under 10%', `under ${Math.round(g(10))} g`]]),
      note: 'Choose whole grains, millets, pulses, fruit and vegetables over refined flour and sugar. The WHO recommends keeping free sugars under 5-10% of calories. People with diabetes should set carb targets with their doctor.',
    };
  }),

  'fat-intake-calculator': defineProcessor(z.object(energy), (o) => {
    const c = dailyCalories(o);
    const g = (pct: number) => (c.calories * pct) / 100 / 9;
    return {
      result: `${Math.round(g(20))}-${Math.round(g(35))} g of fat a day`,
      stats: { 'Fat a day (20-35% of calories)': `${Math.round(g(20))} - ${Math.round(g(35))} g`, 'Saturated fat - keep under (10%)': `${Math.round(g(10))} g`, 'Trans fat': 'As little as possible (under 1%)', 'Daily calories': `${Math.round(c.calories).toLocaleString('en-IN')} kcal`, 'Cooking oil + ghee guide (ICMR-NIN)': '20-30 g (4-6 teaspoons)' },
      steps: [`Daily calories = ${Math.round(c.calories)} kcal`, 'Fat has 9 kcal per gram', `20% = ${Math.round(g(20))} g; 35% = ${Math.round(g(35))} g; saturated under 10% = ${Math.round(g(10))} g`],
      table: table(['Share of calories', 'Fat a day'], [20, 25, 30, 35].map((p) => [`${p}%`, `${Math.round(g(p))} g`])),
      note: 'Visible fats (oil, ghee, butter) are only part of the total - nuts, dairy, meat and snacks add more. Favour unsaturated fats (nuts, seeds, mustard, groundnut and olive oils) over ghee, butter and vanaspati.',
    };
  }),

  // ---------- Clinical ----------
  'egfr-calculator': defineProcessor(z.object({ creatinine: n(0.05, 3000, 'the creatinine'), unit: z.enum(['mgdl', 'umol']).optional().default('mgdl'), age: n(1, 120, 'the age'), sex: sexField, weightKg: opt(1, 400), heightCm: opt(30, 250) }), (o) => {
    const scr = o.unit === 'umol' ? o.creatinine / CREATININE_UMOL_PER_MGDL : o.creatinine;
    if (scr < 0.05 || scr > 30) throw new ToolError('Enter a creatinine between 0.05 and 30 mg/dL (4-2,650 µmol/L)', 'INVALID_INPUT');
    if (o.age < 18) {
      if (!o.heightCm) throw new ToolError('For children, enter the height to use the Schwartz equation', 'MISSING_INPUT');
      const s = schwartz(scr, o.heightCm);
      return {
        result: `eGFR about ${Math.round(s)} mL/min/1.73 m² (Schwartz)`,
        stats: { 'eGFR (bedside Schwartz)': `${fmt(s, 1)} mL/min/1.73 m²`, Creatinine: `${fmt(scr, 2)} mg/dL` },
        steps: ['Children: eGFR = 0.413 × height (cm) ÷ creatinine (mg/dL)', `= 0.413 × ${o.heightCm} ÷ ${fmt(scr, 2)} = ${fmt(s, 1)}`],
        note: `Normal for children over 2 is above about 90. ${MEDICAL}`,
      };
    }
    const e = egfrCkdEpi2021(scr, o.age, o.sex);
    const st = ckdStage(e);
    const cg = o.weightKg ? cockcroftGault(scr, o.age, o.weightKg, o.sex) : undefined;
    return {
      result: `eGFR ${Math.round(e)} mL/min/1.73 m² - stage ${st.stage}`,
      stats: { 'eGFR (CKD-EPI 2021)': `${fmt(e, 1)} mL/min/1.73 m²`, 'Kidney function stage': `${st.stage} - ${st.label}`, Creatinine: `${fmt(scr, 2)} mg/dL (${fmt(scr * CREATININE_UMOL_PER_MGDL, 0)} µmol/L)`, ...(cg !== undefined ? { 'Creatinine clearance (Cockcroft-Gault)': `${fmt(cg, 1)} mL/min` } : {}) },
      steps: [`CKD-EPI 2021: 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^−1.2 × 0.9938^age${o.sex === 'female' ? ' × 1.012' : ''}`, `κ = ${o.sex === 'female' ? 0.7 : 0.9}, α = ${o.sex === 'female' ? '−0.241' : '−0.302'}; Scr = ${fmt(scr, 3)} mg/dL`, `eGFR = ${fmt(e, 2)}`],
      table: table(['Stage', 'eGFR', 'Kidney function'], [['G1', '90 or more', 'Normal or high'], ['G2', '60-89', 'Mildly decreased'], ['G3a', '45-59', 'Mildly to moderately decreased'], ['G3b', '30-44', 'Moderately to severely decreased'], ['G4', '15-29', 'Severely decreased'], ['G5', 'under 15', 'Kidney failure']]),
      chart: { type: 'scale', value: Math.min(e, 130), min: 0, max: 130, valueLabel: fmt(e, 0), bands: [{ label: 'G5', from: 0, to: 15, tone: 'bad' }, { label: 'G4', from: 15, to: 30, tone: 'bad' }, { label: 'G3', from: 30, to: 60, tone: 'warn' }, { label: 'G2', from: 60, to: 90, tone: 'info' }, { label: 'G1', from: 90, to: 130, tone: 'good' }] },
      note: `Chronic kidney disease is diagnosed only when a low eGFR (or kidney damage) lasts more than 3 months. eGFR naturally falls with age. ${MEDICAL}`,
    };
  }),

  'body-surface-area-calculator': defineProcessor(z.object(body), (o) => {
    const b = readBody(o);
    const r = bsa(b.cm, b.kg);
    return {
      result: `Body surface area ${fmt(r.Mosteller, 3)} m² (Mosteller)`,
      stats: { 'BSA (Mosteller)': `${fmt(r.Mosteller, 3)} m²`, 'Du Bois': `${fmt(r['Du Bois'], 3)} m²`, Haycock: `${fmt(r.Haycock, 3)} m²`, 'Gehan & George': `${fmt(r['Gehan & George'], 3)} m²`, Boyd: `${fmt(r.Boyd, 3)} m²` },
      steps: [`Mosteller: BSA = √(height × weight ÷ 3600) = √(${fmt(b.cm, 1)} × ${fmt(b.kg, 1)} ÷ 3600) = ${fmt(r.Mosteller, 4)} m²`],
      note: `Used to dose chemotherapy and some other medicines, and to index heart and kidney measurements. The average adult BSA is about 1.7 m² (1.9 for men, 1.6 for women). ${MEDICAL}`,
    };
  }),

  'bac-calculator': defineProcessor(z.object({ sex: sexField, units: z.enum(['metric', 'imperial']).optional().default('metric'), weightKg: opt(1, 500), weightLb: opt(2, 1100), drinks: optionalText(), hours: n(0, 72, 'the hours since you started drinking') }), (o) => {
    const b = readBody({ ...o }, { weight: true, height: false });
    const lines = o.drinks
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line, k) => {
        const parts = line.split(',').map((s) => s.trim());
        const nums = parts.slice(-2).map((s) => Number(s.replace(/[%mlML\s]/g, '')));
        if (parts.length < 3 || nums.some((v) => !Number.isFinite(v) || v < 0) || nums[1] > 100) throw new ToolError(`Line ${k + 1}: write "drink, ml, alcohol %"`, 'INVALID_LINE');
        return { name: parts.slice(0, -2).join(','), ml: nums[0], abv: nums[1], g: alcoholGrams(nums[0], nums[1]) };
      });
    if (!lines.length) throw new ToolError('List what you drank, one drink per line', 'MISSING_INPUT');
    const grams = lines.reduce((s, l) => s + l.g, 0);
    const w = widmark({ grams, kg: b.kg, sex: o.sex, hours: o.hours });
    const mg = w.now * 1000;
    const overIndia = w.now > 0.03;
    return {
      result: `Estimated BAC ${fmt(w.now, 3)}% (${fmt(mg, 0)} mg per 100 ml)`,
      stats: { 'Estimated BAC now': `${fmt(w.now, 3)}% (${fmt(mg, 0)} mg/100 ml)`, 'India legal driving limit (30 mg/100 ml)': overIndia ? 'Over the limit - do not drive' : w.now > 0 ? 'Under the limit - but any alcohol impairs driving' : 'Zero', 'Time until under 30 mg/100 ml': overIndia ? `about ${fmt(w.hoursTo(0.03), 1)} hours` : '-', 'Time until fully sober': `about ${fmt(w.hoursToZero, 1)} hours`, 'Alcohol consumed': `${fmt(grams, 1)} g (${fmt(grams / 10, 1)} standard drinks of 10 g)`, 'Peak BAC': `${fmt(w.peak, 3)}%` },
      steps: [`Alcohol = ml × alcohol % × 0.789 g/ml = ${fmt(grams, 1)} g`, `Widmark: BAC = ${fmt(grams, 1)} g ÷ (${w.r} × ${fmt(b.kg, 1)} kg × 1000) × 100 = ${fmt(w.peak, 3)}%`, `Minus ${w.beta}% per hour × ${o.hours} h = ${fmt(w.now, 3)}%`],
      table: table(['Drink', 'Amount', 'Alcohol %', 'Pure alcohol'], lines.map((l) => [l.name, `${fmt(l.ml, 0)} ml`, `${l.abv}%`, `${fmt(l.g, 1)} g`])),
      chart: { type: 'scale', value: Math.min(w.now, 0.2), min: 0, max: 0.2, valueLabel: `${fmt(w.now, 3)}%`, bands: [{ label: 'Under 0.03%', from: 0, to: 0.03, tone: 'info' }, { label: 'Over India limit', from: 0.03, to: 0.08, tone: 'warn' }, { label: 'Heavily impaired', from: 0.08, to: 0.2, tone: 'bad' }] },
      note: 'This is a rough estimate - food, medicines, health and drinking speed change real BAC a lot, and impairment starts with the first drink. Never drive after drinking: use a cab or a designated driver. Only time lowers BAC - coffee, water or a shower do not.',
    };
  }),

  'child-height-calculator': defineProcessor(z.object({ sex: z.enum(['male', 'female']).optional().default('male'), units: z.enum(['metric', 'imperial']).optional().default('metric'), fatherCm: opt(100, 250), motherCm: opt(100, 250), fatherFt: opt(3, 8), fatherIn: opt(0, 11.99), motherFt: opt(3, 8), motherIn: opt(0, 11.99) }), (o) => {
    const f = o.units === 'metric' ? o.fatherCm : o.fatherFt !== undefined ? (o.fatherFt * 12 + (o.fatherIn ?? 0)) * 2.54 : undefined;
    const m = o.units === 'metric' ? o.motherCm : o.motherFt !== undefined ? (o.motherFt * 12 + (o.motherIn ?? 0)) * 2.54 : undefined;
    if (!f || !m) throw new ToolError('Enter both parents\' heights', 'MISSING_INPUT');
    const h = midParentalHeight(f, m, o.sex as Sex);
    const show = (cm: number) => (o.units === 'metric' ? `${fmt(cm, 1)} cm` : `${Math.floor(cm / 2.54 / 12)} ft ${fmt((cm / 2.54) % 12, 1)} in`);
    return {
      result: `Predicted adult height about ${show(h.target)}`,
      stats: { 'Predicted adult height': show(h.target), 'Likely range (about 95% of children)': `${show(h.low)} - ${show(h.high)}`, 'In the other unit': o.units === 'metric' ? `${Math.floor(h.target / 2.54 / 12)} ft ${fmt((h.target / 2.54) % 12, 1)} in` : `${fmt(h.target, 1)} cm` },
      steps: [`Mid-parental height = (father ${fmt(f, 1)} + mother ${fmt(m, 1)} ${o.sex === 'male' ? '+' : '−'} 13 cm) ÷ 2 = ${fmt(h.target, 1)} cm`, 'Most children end up within about ±8.5 cm of this'],
      note: 'Genes set the range; nutrition, sleep, activity and health decide where in it a child lands. If a child grows unusually slowly or fast, see a paediatrician, who will use growth charts.',
    };
  }),

  // ---------- Science ----------
  'speed-distance-time-calculator': defineProcessor(
    z.object({ solve: z.enum(['speed', 'distance', 'time']).optional().default('speed'), distance: opt(0), distanceUnit: z.enum(['km', 'm', 'mi']).optional().default('km'), hours: opt(0), minutes: opt(0), seconds: opt(0), speed: opt(0), speedUnit: z.enum(['kmh', 'ms', 'mph']).optional().default('kmh') }),
    (o) => {
      const toKm = { km: 1, m: 0.001, mi: 1.609344 }[o.distanceUnit];
      const toKmh = { kmh: 1, ms: 3.6, mph: 1.609344 }[o.speedUnit];
      const hours = (o.hours ?? 0) + (o.minutes ?? 0) / 60 + (o.seconds ?? 0) / 3600;
      if (o.solve !== 'distance' && !o.distance) throw new ToolError('Enter the distance', 'MISSING_INPUT');
      if (o.solve !== 'time' && !hours) throw new ToolError('Enter the time', 'MISSING_INPUT');
      if (o.solve !== 'speed' && !o.speed) throw new ToolError('Enter the speed', 'MISSING_INPUT');
      const r = sdt({ distanceKm: o.solve === 'distance' ? undefined : o.distance! * toKm, hours: o.solve === 'time' ? undefined : hours, kmh: o.solve === 'speed' ? undefined : o.speed! * toKmh });
      const hms = (h: number) => {
        const s = Math.round(h * 3600);
        return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min ${s % 60} s`;
      };
      const head = o.solve === 'speed' ? ['Speed', `${sig(r.kmh)} km/h`] : o.solve === 'distance' ? ['Distance', `${sig(r.distanceKm)} km`] : ['Time', hms(r.hours)];
      const paceMin = r.kmh ? 60 / r.kmh : 0;
      return {
        result: `${head[0]}: ${head[1]}`,
        stats: { [head[0]]: head[1], 'Speed in all units': `${sig(r.kmh)} km/h = ${sig(r.kmh / 3.6)} m/s = ${sig(r.kmh / 1.609344)} mph`, 'Distance in km and miles': `${sig(r.distanceKm)} km = ${sig(r.distanceKm / 1.609344)} miles`, 'Time (h, min, s)': hms(r.hours), 'Pace': `${Math.floor(paceMin)}:${String(Math.round((paceMin % 1) * 60)).padStart(2, '0')} min per km` },
        steps: [o.solve === 'speed' ? 'Speed = distance ÷ time' : o.solve === 'distance' ? 'Distance = speed × time' : 'Time = distance ÷ speed', `= ${head[1]}`],
      };
    }
  ),

  'density-calculator': defineProcessor(
    z.object({ solve: z.enum(['density', 'mass', 'volume']).optional().default('density'), mass: opt(0), massUnit: z.enum(['g', 'kg']).optional().default('g'), volume: opt(0), volumeUnit: z.enum(['cm3', 'ml', 'l', 'm3']).optional().default('cm3'), density: opt(0), densityUnit: z.enum(['gcm3', 'kgm3']).optional().default('gcm3') }),
    (o) => {
      const kg = (o.mass ?? 0) * (o.massUnit === 'g' ? 0.001 : 1);
      const m3 = (o.volume ?? 0) * { cm3: 1e-6, ml: 1e-6, l: 1e-3, m3: 1 }[o.volumeUnit];
      const rhoIn = (o.density ?? 0) * (o.densityUnit === 'gcm3' ? 1000 : 1);
      let rho = rhoIn;
      let mass = kg;
      let vol = m3;
      if (o.solve === 'density') {
        if (!kg || !m3) throw new ToolError('Enter the mass and the volume', 'MISSING_INPUT');
        rho = kg / m3;
      } else if (o.solve === 'mass') {
        if (!rhoIn || !m3) throw new ToolError('Enter the density and the volume', 'MISSING_INPUT');
        mass = rhoIn * m3;
      } else {
        if (!rhoIn || !kg) throw new ToolError('Enter the density and the mass', 'MISSING_INPUT');
        vol = kg / rhoIn;
      }
      const nearest = [...DENSITIES].sort((a, b) => Math.abs(Math.log(a[1] / rho)) - Math.abs(Math.log(b[1] / rho)))[0];
      const head = o.solve === 'density' ? ['Density', `${sig(rho / 1000)} g/cm³`] : o.solve === 'mass' ? ['Mass', `${sig(mass)} kg`] : ['Volume', `${sig(vol * 1e6)} cm³`];
      return {
        result: `${head[0]}: ${head[1]}`,
        stats: { [head[0]]: head[1], 'Density in both units': `${sig(rho / 1000)} g/cm³ = ${sig(rho)} kg/m³`, 'Mass in g and kg': `${sig(mass * 1000)} g = ${sig(mass)} kg`, 'Volume in cm³ and litres': `${sig(vol * 1e6)} cm³ = ${sig(vol * 1000)} litres`, 'In water it would': rho < 1000 ? 'Float' : rho > 1000 ? 'Sink' : 'Neither float nor sink', 'Closest common material': `${nearest[0]} (${sig(nearest[1] / 1000)} g/cm³)` },
        steps: ['ρ = m ÷ V', o.solve === 'density' ? `= ${sig(mass * 1000)} g ÷ ${sig(vol * 1e6)} cm³ = ${sig(rho / 1000)} g/cm³` : o.solve === 'mass' ? `m = ρ × V = ${sig(mass)} kg` : `V = m ÷ ρ = ${sig(vol * 1e6)} cm³`],
        table: table(['Material', 'Density (g/cm³)'], DENSITIES.map(([k, v]) => [k, sig(v / 1000, 4)])),
      };
    }
  ),

  'molecular-weight-calculator': defineProcessor(z.object({ formula: z.string({ required_error: 'Enter a chemical formula' }).trim().min(1, 'Enter a chemical formula'), grams: opt(0) }), (o) => {
    let r;
    try {
      r = molarMass(o.formula);
    } catch (e) {
      throw new ToolError(`${(e as Error).message} - check the formula (element symbols are case-sensitive: Co is cobalt, CO is carbon monoxide)`, 'INVALID_FORMULA');
    }
    return {
      result: `${o.formula}: ${sig(r.total, 7)} g/mol`,
      stats: { 'Molar mass': `${sig(r.total, 7)} g/mol`, Atoms: String(r.rows.reduce((s, x) => s + x.n, 0)), ...(o.grams ? { [`Moles in ${o.grams} g`]: `${sig(o.grams / r.total)} mol`, Molecules: `${(o.grams / r.total * 6.02214076e23).toExponential(4)}` } : {}) },
      steps: [r.rows.map((x) => `${x.el}: ${x.n} × ${x.weight}`).join(' + '), `= ${sig(r.total, 7)} g/mol`],
      table: table(['Element', 'Atoms', 'Atomic weight', 'Mass', 'Mass %'], r.rows.map((x) => [x.el, x.n, x.weight, sig(x.mass, 7), `${fmt(x.pct, 3)}%`])),
      chart: { type: 'donut', items: r.rows.map((x) => ({ label: x.el, value: x.mass })), format: 'number' },
    };
  }),

  'molarity-calculator': defineProcessor(
    z.object({ solve: z.enum(['mass', 'molarity', 'volume', 'dilution']).optional().default('mass'), formula: z.string().optional().default(''), mw: opt(0), mass: opt(0), molarity: opt(0), volumeMl: opt(0), c1: opt(0), c2: opt(0), v2: opt(0) }),
    (o) => {
      if (o.solve === 'dilution') {
        if (!o.c1 || !o.c2 || !o.v2) throw new ToolError('Enter the stock concentration, the final concentration and the final volume', 'MISSING_INPUT');
        if (o.c2 > o.c1) throw new ToolError('You cannot dilute to a higher concentration than the stock', 'INVALID_INPUT');
        const v1 = (o.c2 * o.v2) / o.c1;
        return {
          result: `Take ${sig(v1)} ml of stock and add ${sig(o.v2 - v1)} ml of solvent`,
          stats: { 'Stock solution needed': `${sig(v1)} ml`, 'Solvent to add': `${sig(o.v2 - v1)} ml`, 'Dilution factor': `${sig(o.c1 / o.c2)}×` },
          steps: ['C₁V₁ = C₂V₂', `V₁ = ${o.c2} × ${o.v2} ÷ ${o.c1} = ${sig(v1)} ml`],
        };
      }
      let mw = o.mw ?? 0;
      if (o.formula.trim()) {
        try {
          mw = molarMass(o.formula).total;
        } catch (e) {
          throw new ToolError(`Formula: ${(e as Error).message}`, 'INVALID_FORMULA');
        }
      }
      if (!mw) throw new ToolError('Enter a chemical formula or the molar mass', 'MISSING_INPUT');
      const L = (o.volumeMl ?? 0) / 1000;
      let mass = o.mass ?? 0;
      let M = o.molarity ?? 0;
      let vol = L;
      if (o.solve === 'mass') {
        if (!M || !L) throw new ToolError('Enter the molarity and the volume', 'MISSING_INPUT');
        mass = M * L * mw;
      } else if (o.solve === 'molarity') {
        if (!mass || !L) throw new ToolError('Enter the mass and the volume', 'MISSING_INPUT');
        M = mass / mw / L;
      } else {
        if (!mass || !M) throw new ToolError('Enter the mass and the molarity', 'MISSING_INPUT');
        vol = mass / mw / M;
      }
      const head = o.solve === 'mass' ? ['Mass to weigh', `${sig(mass)} g`] : o.solve === 'molarity' ? ['Molarity', `${sig(M)} mol/L (M)`] : ['Volume', `${sig(vol * 1000)} ml`];
      return {
        result: `${head[0]}: ${head[1]}`,
        stats: { [head[0]]: head[1], 'Molar mass': `${sig(mw, 7)} g/mol`, Moles: `${sig(mass / mw)} mol`, 'Mass concentration': `${sig(M * mw)} g/L` },
        steps: ['Molarity = moles ÷ litres; moles = mass ÷ molar mass', o.solve === 'mass' ? `Mass = ${sig(M)} mol/L × ${sig(L)} L × ${sig(mw, 7)} g/mol = ${sig(mass)} g` : o.solve === 'molarity' ? `M = ${sig(mass)} g ÷ ${sig(mw, 7)} g/mol ÷ ${sig(L)} L = ${sig(M)} M` : `V = ${sig(mass)} g ÷ ${sig(mw, 7)} ÷ ${sig(M)} M = ${sig(vol * 1000)} ml`],
        note: 'Dissolve the solid in less solvent first, then top up to the final volume in a volumetric flask.',
      };
    }
  ),
};
