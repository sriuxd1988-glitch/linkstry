import { CatalogTool, field, select, when } from './types';

/**
 * Batch N4: health and science calculators from the calculator.net comparison (module "science").
 * Formulas live in lib/science-math.ts.
 */

const browserOnly = 'Calculations run in your browser - nothing you enter is sent anywhere or saved.';
const MEDICAL = 'This is an estimate for general information, not medical advice. Talk to a doctor about your own health.';
const num = (key: string, label: string, def: number | '', extra: Record<string, unknown> = {}) => field(key, label, 'number', { default: def, ...extra });
const wide = <T extends object>(o: T) => ({ ...o, wide: true });
const unitsOption = select('units', 'Units', [['metric', 'Metric (kg, cm)'], ['imperial', 'Imperial (lb, ft, in)']]);
function bodyOptions(o: { kg?: number; cm?: number }) {
  const totalIn = o.cm ? Math.round(o.cm / 2.54) : 0;
  return [
    ...(o.kg !== undefined ? [when(num('weightKg', 'Weight', o.kg, { suffix: 'kg' }), 'units', 'metric'), when(num('weightLb', 'Weight', Math.round(o.kg / 0.45359237), { suffix: 'lb' }), 'units', 'imperial')] : []),
    ...(o.cm !== undefined ? [when(num('heightCm', 'Height', o.cm, { suffix: 'cm' }), 'units', 'metric'), when(num('heightFt', 'Height (feet)', Math.floor(totalIn / 12), { suffix: 'ft' }), 'units', 'imperial'), when(num('heightIn', 'Height (inches)', totalIn % 12, { suffix: 'in' }), 'units', 'imperial')] : []),
  ];
}
const energyOptions = [
  select('sex', 'Sex', [['female', 'Female'], ['male', 'Male']]),
  num('age', 'Age', 30, { suffix: 'years', slider: [15, 90, 1] }),
  unitsOption,
  ...bodyOptions({ kg: 62, cm: 165 }),
  select('activity', 'Activity level', [['moderate', 'Moderate (3-5 days a week)'], ['sedentary', 'Sedentary'], ['light', 'Light (1-3 days a week)'], ['active', 'Active (6-7 days a week)'], ['athlete', 'Very active']]),
  select('goal', 'Goal', [['maintain', 'Maintain weight'], ['lose', 'Lose weight'], ['gain', 'Gain weight']]),
];

const s = (group: string, extra: Record<string, unknown>) => ({ module: 'science', layout: 'calculator', noTextInput: true, group, ...extra });

export const n4Calculators: CatalogTool[] = [
  // ---------- Nutrition ----------
  {
    name: 'Carbohydrate Calculator',
    slug: 'carbohydrate-calculator',
    shortDesc: 'How many grams of carbs to eat a day',
    longDesc: 'Work out your daily carbohydrate needs in grams from your calories, using the recommended 45-65% range, with amounts for balanced, low-carb and keto diets.',
    type: 'FUN',
    processorConfig: s('health', { tableTitle: 'Carbs by diet style', options: energyOptions }),
    guide: {
      howItWorks: ['Your daily calories are estimated (Mifflin-St Jeor BMR × activity, adjusted for your goal).', 'The recommended range is 45-65% of calories from carbohydrate.', 'Each gram of carbohydrate has 4 kcal.'],
      requirements: ['Sex, age, weight, height, activity and goal.'],
      tips: ['Quality matters more than the exact number - whole grains, millets, dal and vegetables release energy slowly.', 'Keep added sugar under 5-10% of calories.'],
      limitations: [MEDICAL, 'People with diabetes should set carb targets with their doctor or a dietitian.'],
      privacy: browserOnly,
      examples: [{ label: 'Woman, 62 kg, moderately active', input: { sex: 'female', age: 30, units: 'metric', weightKg: 62, heightCm: 165, activity: 'moderate', goal: 'maintain' } }, { label: 'Man losing weight', input: { sex: 'male', age: 35, units: 'metric', weightKg: 85, heightCm: 175, activity: 'light', goal: 'lose' } }],
      formula: [{ expression: 'Carbs (g) = Daily calories × 45-65% ÷ 4' }],
      workedExamples: [{ title: 'Woman, 62 kg, moderately active', text: 'About 2,077 kcal a day: 234-338 g of carbohydrate, or 78-113 g per meal over three meals.' }],
      definitions: [['Carbohydrate', 'Sugars, starches and fibre - the body\'s main fuel.'], ['Net carbs', 'Total carbs minus fibre.']],
    },
    faqs: [{ q: 'How many carbs a day for weight loss?', a: 'Calories matter most; many people find 100-150 g a day sustainable. Keto diets go under 50 g.' }],
  },
  {
    name: 'Fat Intake Calculator',
    slug: 'fat-intake-calculator',
    shortDesc: 'How much fat and saturated fat to eat a day',
    longDesc: 'Calculate your recommended daily fat intake (20-35% of calories) and the limit for saturated fat, in grams.',
    type: 'FUN',
    processorConfig: s('health', { tableTitle: 'Fat at different shares', options: energyOptions }),
    guide: {
      howItWorks: ['Daily calories are estimated from your details.', 'Fat should give 20-35% of calories; saturated fat under 10%.', 'Each gram of fat has 9 kcal.'],
      requirements: ['Sex, age, weight, height, activity and goal.'],
      tips: ['Swap ghee and vanaspati for nuts, seeds and plant oils like mustard or groundnut.', 'Avoid trans fats in fried and bakery snacks.'],
      limitations: [MEDICAL],
      privacy: browserOnly,
      examples: [{ label: 'Woman, 62 kg', input: { sex: 'female', age: 30, units: 'metric', weightKg: 62, heightCm: 165, activity: 'moderate', goal: 'maintain' } }, { label: 'Man, 80 kg, active', input: { sex: 'male', age: 28, units: 'metric', weightKg: 80, heightCm: 178, activity: 'active', goal: 'maintain' } }],
      formula: [{ expression: 'Fat (g) = Daily calories × 20-35% ÷ 9' }],
      workedExamples: [{ title: 'Woman, 2,077 kcal', text: '46-81 g of fat a day, with saturated fat under 23 g.' }],
      definitions: [['Saturated fat', 'Fat solid at room temperature (ghee, butter, coconut oil).'], ['Trans fat', 'Industrially hardened fat - the most harmful kind.']],
    },
    faqs: [{ q: 'Is fat bad for you?', a: 'No - you need fat for hormones and vitamins A, D, E and K. The type matters: favour unsaturated fats.' }],
  },

  // ---------- Clinical ----------
  {
    name: 'eGFR Calculator',
    slug: 'egfr-calculator',
    shortDesc: 'Kidney function (eGFR) from serum creatinine',
    longDesc: 'Estimate kidney function (eGFR) from a blood creatinine result with the CKD-EPI 2021 equation (or the Schwartz equation for children), see the CKD stage, and optional Cockcroft-Gault creatinine clearance.',
    type: 'FUN',
    processorConfig: s('health', { tableTitle: 'Kidney function stages', options: [num('creatinine', 'Serum creatinine', 1.0), select('unit', 'Unit', [['mgdl', 'mg/dL'], ['umol', 'µmol/L']]), num('age', 'Age', 50, { suffix: 'years' }), select('sex', 'Sex', [['female', 'Female'], ['male', 'Male']]), num('weightKg', 'Weight (optional, for Cockcroft-Gault)', '', { suffix: 'kg' }), num('heightCm', 'Height (children only)', '', { suffix: 'cm' })] }),
    guide: {
      howItWorks: ['Adults: the CKD-EPI 2021 equation (without race) uses creatinine, age and sex.', 'Children under 18: the bedside Schwartz equation uses height and creatinine.', 'Stages G1-G5 follow the KDIGO guidelines.'],
      requirements: ['A blood creatinine result, age and sex.'],
      tips: ['Indian labs report creatinine in mg/dL (normal roughly 0.6-1.2).', 'Dehydration, a heavy meat meal or creatine supplements can raise creatinine temporarily.'],
      limitations: [MEDICAL, 'Less accurate for very muscular or very thin people, pregnancy, and fast-changing kidney function.'],
      privacy: browserOnly,
      examples: [{ label: 'Woman, 50, creatinine 1.0', input: { creatinine: 1.0, unit: 'mgdl', age: 50, sex: 'female' } }, { label: 'Man, 50, 88.4 µmol/L, 72 kg', input: { creatinine: 88.4, unit: 'umol', age: 50, sex: 'male', weightKg: 72 } }, { label: 'Child, 120 cm', input: { creatinine: 0.5, unit: 'mgdl', age: 8, sex: 'male', heightCm: 120 } }],
      formula: [{ expression: 'eGFR = 142 × min(Scr/κ, 1)^α × max(Scr/κ, 1)^−1.200 × 0.9938^age × 1.012 (if female)', where: [['κ', '0.7 women, 0.9 men'], ['α', '−0.241 women, −0.302 men']] }],
      workedExamples: [{ title: 'Woman, 50, creatinine 1.0 mg/dL', text: 'eGFR 68.6 - stage G2 (mildly decreased). A man of the same age and creatinine has 91.7 (G1).' }],
      definitions: [['eGFR', 'Estimated glomerular filtration rate - how much blood the kidneys filter per minute.'], ['Creatinine', 'A waste product from muscles, cleared by the kidneys.']],
    },
    faqs: [{ q: 'Is an eGFR of 60-89 a problem?', a: 'Not by itself - it is common with age. Kidney disease is diagnosed when eGFR stays below 60 for 3 months, or there are other signs such as protein in the urine.' }],
  },
  {
    name: 'Body Surface Area Calculator',
    slug: 'body-surface-area-calculator',
    shortDesc: 'Body surface area by Mosteller, Du Bois and other formulas',
    longDesc: 'Calculate body surface area (BSA) in m² with the Mosteller, Du Bois, Haycock, Gehan & George and Boyd formulas.',
    type: 'FUN',
    processorConfig: s('health', { options: [unitsOption, ...bodyOptions({ kg: 70, cm: 170 })] }),
    guide: {
      howItWorks: ['Each formula estimates skin surface area from height and weight.', 'Mosteller (√(height × weight ÷ 3600)) is the most widely used today.'],
      requirements: ['Height and weight.'],
      tips: ['Haycock is often preferred for children.'],
      limitations: [MEDICAL],
      privacy: browserOnly,
      examples: [{ label: '170 cm, 70 kg', input: { units: 'metric', weightKg: 70, heightCm: 170 } }, { label: '5 ft 2 in, 120 lb', input: { units: 'imperial', weightLb: 120, heightFt: 5, heightIn: 2 } }],
      formula: [{ expression: 'Mosteller BSA = √(height (cm) × weight (kg) ÷ 3600)' }, { expression: 'Du Bois BSA = 0.007184 × W^0.425 × H^0.725' }],
      workedExamples: [{ title: '170 cm, 70 kg', text: 'Mosteller √(170 × 70 ÷ 3600) = 1.818 m²; Du Bois gives 1.810 m².' }],
      definitions: [['BSA', 'Body surface area, in square metres.']],
    },
    faqs: [{ q: 'Why is BSA used for chemotherapy doses?', a: 'It tracks metabolic size better than weight alone, so doses are given per m².' }],
  },
  {
    name: 'Blood Alcohol (BAC) Calculator',
    slug: 'bac-calculator',
    shortDesc: 'Estimate blood alcohol and when you will be under the limit',
    longDesc: 'Estimate your blood alcohol concentration (BAC) from what you drank with the Widmark formula, compared with India\'s 30 mg/100 ml driving limit, and how long until it falls.',
    type: 'FUN',
    processorConfig: s('health', { tableTitle: 'What you drank', options: [select('sex', 'Sex', [['male', 'Male'], ['female', 'Female']]), unitsOption, ...bodyOptions({ kg: 70 }), { key: 'drinks', type: 'textarea', label: 'Drinks - one per line: drink, ml, alcohol %', default: 'Beer, 650, 5\nWhisky, 60, 42.8', wide: true }, num('hours', 'Hours since you started drinking', 1, { slider: [0, 24, 0.5] })] }),
    guide: {
      howItWorks: ['Grams of alcohol = ml × alcohol % × 0.789.', 'Widmark: BAC = alcohol ÷ (body water factor × weight) - 0.68 for men, 0.55 for women.', 'The body removes about 0.015% BAC an hour.'],
      requirements: ['Your weight, sex, what you drank and when you started.'],
      tips: ['A large beer (650 ml, 5%) has about 26 g of alcohol; a 60 ml peg of whisky about 20 g.', 'Only time lowers BAC.'],
      limitations: ['A rough estimate - real BAC varies a lot. Never use it to decide whether to drive.'],
      privacy: browserOnly,
      examples: [{ label: 'Beer and a peg, 1 hour', input: { sex: 'male', units: 'metric', weightKg: 70, drinks: 'Beer, 650, 5\nWhisky, 60, 42.8', hours: 1 } }, { label: 'Two glasses of wine', input: { sex: 'female', units: 'metric', weightKg: 58, drinks: 'Wine, 150, 12\nWine, 150, 12', hours: 2 } }],
      formula: [{ expression: 'BAC (%) = A ÷ (r × W × 1000) × 100 − 0.015 × hours', where: [['A', 'grams of alcohol'], ['r', '0.68 men, 0.55 women'], ['W', 'weight in kg']] }],
      workedExamples: [{ title: 'A large beer and a peg', text: 'About 46 g of alcohol for a 70 kg man: peak BAC 0.096%, about 0.081% an hour later - well over India\'s 0.03% limit, taking about 3.4 more hours to fall below it.' }],
      definitions: [['BAC', 'Blood alcohol concentration - grams of alcohol per 100 ml of blood, as a %.'], ['30 mg/100 ml', 'India\'s legal driving limit (0.03%), under the Motor Vehicles Act.']],
    },
    faqs: [{ q: 'Does coffee sober you up?', a: 'No - it may make you feel more alert, but BAC falls only with time.' }],
  },
  {
    name: 'Child Height Predictor',
    slug: 'child-height-calculator',
    shortDesc: 'Predict a child\'s adult height from the parents\' heights',
    longDesc: 'Estimate how tall a child will grow as an adult from the mother\'s and father\'s heights (the mid-parental method), with the likely range.',
    type: 'FUN',
    processorConfig: s('health', { options: [select('sex', 'Child', [['male', 'Boy'], ['female', 'Girl']]), select('units', 'Units', [['metric', 'Centimetres'], ['imperial', 'Feet and inches']]), when(num('fatherCm', "Father's height", 175, { suffix: 'cm' }), 'units', 'metric'), when(num('motherCm', "Mother's height", 160, { suffix: 'cm' }), 'units', 'metric'), when(num('fatherFt', "Father's height (ft)", 5), 'units', 'imperial'), when(num('fatherIn', "Father's height (in)", 9), 'units', 'imperial'), when(num('motherFt', "Mother's height (ft)", 5), 'units', 'imperial'), when(num('motherIn', "Mother's height (in)", 3), 'units', 'imperial')] }),
    guide: {
      howItWorks: ['Average the parents\' heights, then add 6.5 cm for a boy or subtract 6.5 cm for a girl.', 'About 95% of children end up within ±8.5 cm of this target.'],
      requirements: ['Both parents\' heights.'],
      tips: ['Good nutrition, sleep and activity help a child reach the upper part of the range.'],
      limitations: ['A genetic estimate only; it cannot account for health or nutrition.'],
      privacy: browserOnly,
      examples: [{ label: 'Boy, parents 175 and 160 cm', input: { sex: 'male', units: 'metric', fatherCm: 175, motherCm: 160 } }, { label: 'Girl, parents 5 ft 9 and 5 ft 3', input: { sex: 'female', units: 'imperial', fatherFt: 5, fatherIn: 9, motherFt: 5, motherIn: 3 } }],
      formula: [{ expression: 'Boy = (father + mother + 13 cm) ÷ 2; Girl = (father + mother − 13 cm) ÷ 2' }],
      workedExamples: [{ title: 'Boy, parents 175 cm and 160 cm', text: '(175 + 160 + 13) ÷ 2 = 174 cm, likely between 165.5 and 182.5 cm.' }],
      definitions: [['Mid-parental height', 'The genetic target height from the parents\' heights.']],
    },
    faqs: [{ q: 'At what age do children stop growing?', a: 'Usually around 14-16 for girls and 16-18 for boys, after puberty.' }],
  },

  // ---------- Science ----------
  {
    name: 'Speed, Distance and Time Calculator',
    slug: 'speed-distance-time-calculator',
    shortDesc: 'Find speed, distance or time from the other two',
    longDesc: 'Calculate speed, distance or travel time from the other two, with results in km/h, m/s and mph, kilometres and miles, and running pace.',
    type: 'FUN',
    processorConfig: s('science', {
      options: [
        select('solve', 'Find the', [['speed', 'Speed'], ['distance', 'Distance'], ['time', 'Time']]),
        when(num('distance', 'Distance', 150), 'solve', 'speed', 'time'),
        when(select('distanceUnit', 'Distance unit', [['km', 'km'], ['m', 'metres'], ['mi', 'miles']]), 'solve', 'speed', 'time'),
        when(num('hours', 'Hours', 2), 'solve', 'speed', 'distance'),
        when(num('minutes', 'Minutes', 30), 'solve', 'speed', 'distance'),
        when(num('seconds', 'Seconds', 0), 'solve', 'speed', 'distance'),
        when(num('speed', 'Speed', 60), 'solve', 'distance', 'time'),
        when(select('speedUnit', 'Speed unit', [['kmh', 'km/h'], ['ms', 'm/s'], ['mph', 'mph']]), 'solve', 'distance', 'time'),
      ],
    }),
    guide: {
      howItWorks: ['Speed = distance ÷ time; distance = speed × time; time = distance ÷ speed.', 'Everything is converted to km and hours, then shown in other units too.'],
      requirements: ['Any two of speed, distance and time.'],
      tips: ['To convert km/h to m/s, divide by 3.6.'],
      limitations: ['Average speed - stops and slowdowns are not modelled.'],
      privacy: browserOnly,
      examples: [{ label: '150 km in 2 h 30 min', input: { solve: 'speed', distance: 150, distanceUnit: 'km', hours: 2, minutes: 30, seconds: 0 } }, { label: '450 km at 75 km/h', input: { solve: 'time', distance: 450, distanceUnit: 'km', speed: 75, speedUnit: 'kmh' } }, { label: '10 m/s for 15 minutes', input: { solve: 'distance', hours: 0, minutes: 15, seconds: 0, speed: 10, speedUnit: 'ms' } }],
      formula: [{ expression: 'Speed = Distance ÷ Time' }],
      workedExamples: [{ title: '150 km in 2 h 30 min', text: '150 ÷ 2.5 = 60 km/h (16.67 m/s, 37.3 mph).' }],
      definitions: [['Average speed', 'Total distance ÷ total time.'], ['Pace', 'Time per kilometre.']],
    },
    faqs: [{ q: 'How long does 450 km take at 75 km/h?', a: '6 hours of driving, plus any breaks.' }],
  },
  {
    name: 'Density Calculator',
    slug: 'density-calculator',
    shortDesc: 'Density, mass or volume - and what material it might be',
    longDesc: 'Calculate density from mass and volume, or mass or volume from density, in g/cm³ and kg/m³, see whether it floats in water, and compare with common materials.',
    type: 'FUN',
    processorConfig: s('science', {
      tableTitle: 'Densities of common materials',
      options: [
        select('solve', 'Find the', [['density', 'Density'], ['mass', 'Mass'], ['volume', 'Volume']]),
        when(num('mass', 'Mass', 500), 'solve', 'density', 'volume'),
        when(select('massUnit', 'Mass unit', [['g', 'grams'], ['kg', 'kilograms']]), 'solve', 'density', 'volume'),
        when(num('volume', 'Volume', 185), 'solve', 'density', 'mass'),
        when(select('volumeUnit', 'Volume unit', [['cm3', 'cm³'], ['ml', 'ml'], ['l', 'litres'], ['m3', 'm³']]), 'solve', 'density', 'mass'),
        when(num('density', 'Density', 7.85), 'solve', 'mass', 'volume'),
        when(select('densityUnit', 'Density unit', [['gcm3', 'g/cm³'], ['kgm3', 'kg/m³']]), 'solve', 'mass', 'volume'),
      ],
    }),
    guide: {
      howItWorks: ['Density ρ = mass ÷ volume.', 'Anything denser than water (1 g/cm³) sinks; less dense floats.'],
      requirements: ['Two of mass, volume and density.'],
      tips: ['Find an object\'s volume by how much water it displaces.', '1 g/cm³ = 1,000 kg/m³.'],
      limitations: ['Densities change slightly with temperature.'],
      privacy: browserOnly,
      examples: [{ label: '500 g, 185 cm³', input: { solve: 'density', mass: 500, massUnit: 'g', volume: 185, volumeUnit: 'cm3' } }, { label: 'Mass of 2 m³ of concrete', input: { solve: 'mass', volume: 2, volumeUnit: 'm3', density: 2400, densityUnit: 'kgm3' } }],
      formula: [{ expression: 'ρ = m ÷ V' }],
      workedExamples: [{ title: '500 g in 185 cm³', text: '2.70 g/cm³ - the density of aluminium. It sinks in water.' }],
      definitions: [['Density', 'Mass per unit volume.'], ['Specific gravity', 'Density compared with water.']],
    },
    faqs: [{ q: 'Why does ice float?', a: 'Ice (0.917 g/cm³) is less dense than liquid water, because its crystal structure has more space.' }],
  },
  {
    name: 'Molecular Weight Calculator',
    slug: 'molecular-weight-calculator',
    shortDesc: 'Molar mass of any chemical formula, with composition',
    longDesc: 'Calculate the molar mass (molecular weight) of a chemical formula - with brackets and hydrates - the percentage of each element, and moles in a given mass.',
    type: 'FUN',
    processorConfig: s('science', { tableTitle: 'Composition', options: [wide(field('formula', 'Chemical formula (e.g. C6H12O6, Ca(OH)2, CuSO4·5H2O)', 'text', { default: 'C6H12O6' })), num('grams', 'Mass in grams (optional, for moles)', 90)] }),
    guide: {
      howItWorks: ['The formula is split into elements and counts, including groups in brackets and hydrates.', 'Each element\'s IUPAC standard atomic weight is multiplied by its count and added up.'],
      requirements: ['A chemical formula with correct capitals (Co is cobalt; CO is carbon monoxide).'],
      tips: ['Write hydrates with a dot: CuSO4·5H2O or CuSO4.5H2O.'],
      limitations: ['Charges and isotopes are not supported.'],
      privacy: browserOnly,
      examples: [{ label: 'Glucose C6H12O6', input: { formula: 'C6H12O6', grams: 90 } }, { label: 'Calcium hydroxide', input: { formula: 'Ca(OH)2' } }, { label: 'Copper sulphate pentahydrate', input: { formula: 'CuSO4·5H2O' } }],
      formula: [{ expression: 'M = Σ (atomic weight × number of atoms)' }],
      workedExamples: [{ title: 'Glucose', text: '6 × 12.011 + 12 × 1.008 + 6 × 15.999 = 180.156 g/mol; 90 g is about 0.5 mol.' }],
      definitions: [['Molar mass', 'Mass of one mole, in g/mol.'], ['Mole', '6.022 × 10²³ particles.']],
    },
    faqs: [{ q: 'Is molecular weight the same as molar mass?', a: 'Numerically yes - molecular weight is in daltons (u) per molecule, molar mass in grams per mole.' }],
  },
  {
    name: 'Molarity Calculator',
    slug: 'molarity-calculator',
    shortDesc: 'Mass to weigh, molarity, volume and dilutions',
    longDesc: 'Calculate how much solid to weigh for a solution of a given molarity, the molarity of a solution, the volume needed, or how to dilute a stock solution (C₁V₁ = C₂V₂).',
    type: 'FUN',
    processorConfig: s('science', {
      options: [
        select('solve', 'Find the', [['mass', 'Mass to dissolve'], ['molarity', 'Molarity'], ['volume', 'Volume of solution'], ['dilution', 'Dilution of a stock solution']]),
        when(field('formula', 'Chemical formula (or enter the molar mass below)', 'text', { default: 'NaCl' }), 'solve', 'mass', 'molarity', 'volume'),
        when(num('mw', 'Molar mass (g/mol, if no formula)', ''), 'solve', 'mass', 'molarity', 'volume'),
        when(num('mass', 'Mass', 7.305, { suffix: 'g' }), 'solve', 'molarity', 'volume'),
        when(num('molarity', 'Molarity', 0.5, { suffix: 'mol/L' }), 'solve', 'mass', 'volume'),
        when(num('volumeMl', 'Volume of solution', 250, { suffix: 'ml' }), 'solve', 'mass', 'molarity'),
        when(num('c1', 'Stock concentration (C₁)', 2, { suffix: 'M' }), 'solve', 'dilution'),
        when(num('c2', 'Final concentration (C₂)', 0.5, { suffix: 'M' }), 'solve', 'dilution'),
        when(num('v2', 'Final volume (V₂)', 100, { suffix: 'ml' }), 'solve', 'dilution'),
      ],
    }),
    guide: {
      howItWorks: ['Molarity = moles ÷ litres of solution; moles = mass ÷ molar mass.', 'Dilution keeps the amount of solute the same: C₁V₁ = C₂V₂.'],
      requirements: ['A formula or molar mass, and two of mass, molarity and volume.'],
      tips: ['Make up to the final volume after dissolving, not by adding a fixed volume of water.'],
      limitations: ['Assumes the solid is pure and fully dissolves.'],
      privacy: browserOnly,
      examples: [{ label: '250 ml of 0.5 M NaCl', input: { solve: 'mass', formula: 'NaCl', molarity: 0.5, volumeMl: 250 } }, { label: 'Molarity of 10 g glucose in 500 ml', input: { solve: 'molarity', formula: 'C6H12O6', mass: 10, volumeMl: 500 } }, { label: 'Dilute 2 M to 0.5 M', input: { solve: 'dilution', c1: 2, c2: 0.5, v2: 100 } }],
      formula: [{ expression: 'Mass (g) = Molarity × Volume (L) × Molar mass' }, { expression: 'C₁V₁ = C₂V₂' }],
      workedExamples: [{ title: '250 ml of 0.5 M NaCl', text: '0.5 × 0.25 × 58.44 = 7.305 g of salt.' }, { title: 'Dilution', text: 'For 100 ml of 0.5 M from a 2 M stock: 25 ml of stock plus 75 ml of water.' }],
      definitions: [['Molarity (M)', 'Moles of solute per litre of solution.']],
    },
    faqs: [{ q: 'Molarity or molality?', a: 'Molarity is per litre of solution; molality is per kilogram of solvent and does not change with temperature.' }],
  },
];
