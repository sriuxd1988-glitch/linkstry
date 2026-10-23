/**
 * Clinical and science formulas for Batch N4. Pure functions, unit-tested against published reference values.
 * Medical results are estimates for general information, not diagnosis.
 */

export type Sex = 'male' | 'female';

// ---------- Kidney function ----------

/** CKD-EPI 2021 creatinine equation (race-free), mL/min/1.73 m²; creatinine in mg/dL */
export function egfrCkdEpi2021(scr: number, age: number, sex: Sex) {
  const k = sex === 'female' ? 0.7 : 0.9;
  const a = sex === 'female' ? -0.241 : -0.302;
  return 142 * Math.min(scr / k, 1) ** a * Math.max(scr / k, 1) ** -1.2 * 0.9938 ** age * (sex === 'female' ? 1.012 : 1);
}
/** Cockcroft-Gault creatinine clearance, mL/min */
export const cockcroftGault = (scr: number, age: number, kg: number, sex: Sex) => (((140 - age) * kg) / (72 * scr)) * (sex === 'female' ? 0.85 : 1);
/** Bedside Schwartz equation for children, mL/min/1.73 m² */
export const schwartz = (scr: number, cm: number) => (0.413 * cm) / scr;
export const CREATININE_UMOL_PER_MGDL = 88.42;

export function ckdStage(egfr: number) {
  if (egfr >= 90) return { stage: 'G1', label: 'Normal or high' };
  if (egfr >= 60) return { stage: 'G2', label: 'Mildly decreased' };
  if (egfr >= 45) return { stage: 'G3a', label: 'Mildly to moderately decreased' };
  if (egfr >= 30) return { stage: 'G3b', label: 'Moderately to severely decreased' };
  if (egfr >= 15) return { stage: 'G4', label: 'Severely decreased' };
  return { stage: 'G5', label: 'Kidney failure' };
}

// ---------- Body surface area ----------

/** Body surface area (m²) by five published formulas; height in cm, weight in kg */
export function bsa(cm: number, kg: number) {
  const g = kg * 1000;
  return {
    Mosteller: Math.sqrt((cm * kg) / 3600),
    'Du Bois': 0.007184 * kg ** 0.425 * cm ** 0.725,
    Haycock: 0.024265 * kg ** 0.5378 * cm ** 0.3964,
    'Gehan & George': 0.0235 * kg ** 0.51456 * cm ** 0.42246,
    Boyd: 0.0003207 * cm ** 0.3 * g ** (0.7285 - 0.0188 * Math.log10(g)),
  };
}

// ---------- Alcohol ----------

export const ETHANOL_DENSITY = 0.789;
/** Grams of pure alcohol in a drink */
export const alcoholGrams = (ml: number, abvPct: number) => ml * (abvPct / 100) * ETHANOL_DENSITY;

/** Widmark formula: BAC (%) = alcohol (g) ÷ (body water ratio × weight in g) × 100 − elimination × hours */
export function widmark(o: { grams: number; kg: number; sex: Sex; hours: number; eliminationPct?: number }) {
  const r = o.sex === 'female' ? 0.55 : 0.68;
  const beta = o.eliminationPct ?? 0.015;
  const peak = (o.grams / (r * o.kg * 1000)) * 100;
  const now = Math.max(0, peak - beta * o.hours);
  return { r, beta, peak, now, hoursToZero: now / beta, hoursTo: (limit: number) => Math.max(0, (now - limit) / beta) };
}

// ---------- Child height ----------

/** Mid-parental height (Tanner): average of the parents' heights ± 6.5 cm for sex, with a ±8.5 cm range */
export function midParentalHeight(fatherCm: number, motherCm: number, sex: Sex) {
  const target = (fatherCm + motherCm + (sex === 'male' ? 13 : -13)) / 2;
  return { target, low: target - 8.5, high: target + 8.5 };
}

// ---------- Motion ----------

/** Speed, distance and time (km, hours, km/h) - give any two */
export function sdt(o: { distanceKm?: number; hours?: number; kmh?: number }) {
  if (o.kmh === undefined) return { distanceKm: o.distanceKm!, hours: o.hours!, kmh: o.distanceKm! / o.hours! };
  if (o.hours === undefined) return { distanceKm: o.distanceKm!, kmh: o.kmh, hours: o.distanceKm! / o.kmh };
  return { kmh: o.kmh, hours: o.hours, distanceKm: o.kmh * o.hours };
}

// ---------- Density ----------

/** Typical densities, kg/m³ (at room temperature unless stated) */
export const DENSITIES: [string, number][] = [
  ['Air (sea level, 15 °C)', 1.225],
  ['Wood, pine (dry)', 500],
  ['Petrol', 745],
  ['Olive oil', 911],
  ['Ice', 917],
  ['Water (4 °C)', 1000],
  ['Sea water', 1025],
  ['Milk', 1033],
  ['Concrete', 2400],
  ['Glass', 2500],
  ['Aluminium', 2700],
  ['Steel', 7850],
  ['Iron', 7874],
  ['Copper', 8960],
  ['Silver', 10490],
  ['Lead', 11340],
  ['Mercury', 13534],
  ['Gold', 19300],
];

// ---------- Chemistry ----------

/** IUPAC standard atomic weights (abridged, conventional values); radioactive elements use their most stable isotope */
export const ATOMIC_WEIGHTS: Record<string, number> = {
  H: 1.008, He: 4.0026, Li: 6.94, Be: 9.0122, B: 10.81, C: 12.011, N: 14.007, O: 15.999, F: 18.998, Ne: 20.18,
  Na: 22.99, Mg: 24.305, Al: 26.982, Si: 28.085, P: 30.974, S: 32.06, Cl: 35.45, Ar: 39.95, K: 39.098, Ca: 40.078,
  Sc: 44.956, Ti: 47.867, V: 50.942, Cr: 51.996, Mn: 54.938, Fe: 55.845, Co: 58.933, Ni: 58.693, Cu: 63.546, Zn: 65.38,
  Ga: 69.723, Ge: 72.63, As: 74.922, Se: 78.971, Br: 79.904, Kr: 83.798, Rb: 85.468, Sr: 87.62, Y: 88.906, Zr: 91.224,
  Nb: 92.906, Mo: 95.95, Tc: 98, Ru: 101.07, Rh: 102.91, Pd: 106.42, Ag: 107.87, Cd: 112.41, In: 114.82, Sn: 118.71,
  Sb: 121.76, Te: 127.6, I: 126.9, Xe: 131.29, Cs: 132.91, Ba: 137.33, La: 138.91, Ce: 140.12, Pr: 140.91, Nd: 144.24,
  Pm: 145, Sm: 150.36, Eu: 151.96, Gd: 157.25, Tb: 158.93, Dy: 162.5, Ho: 164.93, Er: 167.26, Tm: 168.93, Yb: 173.05,
  Lu: 174.97, Hf: 178.49, Ta: 180.95, W: 183.84, Re: 186.21, Os: 190.23, Ir: 192.22, Pt: 195.08, Au: 196.97, Hg: 200.59,
  Tl: 204.38, Pb: 207.2, Bi: 208.98, Po: 209, At: 210, Rn: 222, Fr: 223, Ra: 226, Ac: 227, Th: 232.04,
  Pa: 231.04, U: 238.03, Np: 237, Pu: 244,
};

/**
 * Parse a chemical formula into element counts. Handles groups in () or [], charges are not allowed,
 * and hydrates written with · or * or . (e.g. CuSO4·5H2O).
 */
export function parseFormula(formula: string): Record<string, number> {
  const parts = formula.replace(/\s+/g, '').split(/[·*.•]/);
  const total: Record<string, number> = {};
  for (const part of parts) {
    if (!part) continue;
    const lead = part.match(/^(\d+)(.*)$/);
    const mult = lead ? Number(lead[1]) : 1;
    const body = lead ? lead[2] : part;
    for (const [el, n] of Object.entries(parseGroup(body))) total[el] = (total[el] ?? 0) + n * mult;
  }
  return total;
}
function parseGroup(s: string): Record<string, number> {
  const stack: Record<string, number>[] = [{}];
  let i = 0;
  const num = () => {
    const m = s.slice(i).match(/^\d+/);
    if (!m) return 1;
    i += m[0].length;
    return Number(m[0]);
  };
  while (i < s.length) {
    const c = s[i];
    if (c === '(' || c === '[') {
      stack.push({});
      i++;
    } else if (c === ')' || c === ']') {
      if (stack.length < 2) throw new Error('Unmatched bracket');
      i++;
      const n = num();
      const group = stack.pop()!;
      const top = stack[stack.length - 1];
      for (const [el, k] of Object.entries(group)) top[el] = (top[el] ?? 0) + k * n;
    } else {
      const m = s.slice(i).match(/^[A-Z][a-z]?/);
      if (!m) throw new Error(`Unexpected "${c}"`);
      if (!(m[0] in ATOMIC_WEIGHTS)) throw new Error(`Unknown element "${m[0]}"`);
      i += m[0].length;
      const n = num();
      const top = stack[stack.length - 1];
      top[m[0]] = (top[m[0]] ?? 0) + n;
    }
  }
  if (stack.length !== 1) throw new Error('Unmatched bracket');
  return stack[0];
}
export function molarMass(formula: string) {
  const counts = parseFormula(formula);
  const rows = Object.entries(counts).map(([el, n]) => ({ el, n, weight: ATOMIC_WEIGHTS[el], mass: ATOMIC_WEIGHTS[el] * n }));
  const total = rows.reduce((s, r) => s + r.mass, 0);
  return { total, rows: rows.map((r) => ({ ...r, pct: (r.mass / total) * 100 })) };
}
