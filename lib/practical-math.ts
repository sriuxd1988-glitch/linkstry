/**
 * Car, energy, electrical, logistics, agriculture and everyday maths (Batch C7). Pure functions, unit-tested.
 * Indian rates and factors (IDV schedule, solar subsidy, grid emissions, fertilizer grades) are editable defaults.
 */
import { sip } from './invest-math';

// ---------- Car & travel ----------

/** IRDAI depreciation schedule used to set a car's insured declared value (IDV) */
export const IDV_SCHEDULE: [number, number, string][] = [
  [0.5, 5, 'Up to 6 months'],
  [1, 15, '6 months to 1 year'],
  [2, 20, '1 to 2 years'],
  [3, 30, '2 to 3 years'],
  [4, 40, '3 to 4 years'],
  [5, 50, '4 to 5 years'],
];
export const idvDepreciation = (ageYears: number) => IDV_SCHEDULE.find(([upTo]) => ageYears <= upTo)?.[1] ?? null;

/** Market value with a fixed yearly depreciation rate (declining balance) */
export function carValue(price: number, ratePct: number, years: number) {
  return Array.from({ length: Math.ceil(years) + 1 }, (_, y) => ({ year: y, value: price * (1 - ratePct / 100) ** y }));
}

export function tripCost(o: { km: number; kmPerL: number; fuelPrice: number; roundTrip: boolean; tolls: number; parking: number; perDay: number; days: number; people: number }) {
  const distance = o.km * (o.roundTrip ? 2 : 1);
  const litres = distance / o.kmPerL;
  const fuel = litres * o.fuelPrice;
  const other = o.tolls * (o.roundTrip ? 2 : 1) + o.parking + o.perDay * o.days;
  const total = fuel + other;
  return { distance, litres, fuel, other, total, perPerson: total / Math.max(1, o.people), perKm: total / distance };
}

export function evCharge(o: { batteryKwh: number; fromPct: number; toPct: number; tariff: number; efficiencyPct: number; kmPerKwh: number }) {
  const energy = (o.batteryKwh * (o.toPct - o.fromPct)) / 100;
  const fromGrid = energy / (o.efficiencyPct / 100);
  const cost = fromGrid * o.tariff;
  const range = energy * o.kmPerKwh;
  return { energy, fromGrid, cost, range, perKm: range ? cost / range : 0 };
}

export function evVsPetrol(o: { evPrice: number; petrolPrice: number; kmPerYear: number; kmPerL: number; fuelPrice: number; kmPerKwh: number; tariff: number; evService: number; petrolService: number; years: number }) {
  const petrolRun = (o.kmPerYear / o.kmPerL) * o.fuelPrice + o.petrolService;
  const evRun = (o.kmPerYear / o.kmPerKwh) * o.tariff + o.evService;
  const yearly = petrolRun - evRun;
  const extra = o.evPrice - o.petrolPrice;
  const rows = Array.from({ length: o.years + 1 }, (_, y) => ({ year: y, ev: o.evPrice + evRun * y, petrol: o.petrolPrice + petrolRun * y }));
  return { petrolRun, evRun, yearly, extra, breakEven: yearly > 0 ? Math.max(0, extra) / yearly : Infinity, rows, saving: rows[rows.length - 1].petrol - rows[rows.length - 1].ev, petrolPerKm: petrolRun / o.kmPerYear, evPerKm: evRun / o.kmPerYear };
}

// ---------- Energy ----------

/** PM Surya Ghar central subsidy for homes: ₹30,000/kW for the first 2 kW, ₹18,000 for the 3rd kW, capped at ₹78,000 */
export function suryaGharSubsidy(kw: number) {
  return Math.min(kw, 2) * 30000 + Math.max(0, Math.min(kw, 3) - 2) * 18000;
}

export function solarPlan(o: { monthlyUnits: number; sunHours: number; panelWatt: number; costPerKw: number; tariff: number; subsidy: boolean; lossPct?: number; tariffRise?: number; years?: number }) {
  const loss = (o.lossPct ?? 20) / 100;
  // kWh a day you need ÷ (sun hours × (1 − losses)) = kW of panels
  const kw = o.monthlyUnits / 30 / (o.sunHours * (1 - loss));
  const panels = Math.ceil((kw * 1000) / o.panelWatt);
  const installedKw = (panels * o.panelWatt) / 1000;
  const yearlyUnits = installedKw * o.sunHours * (1 - loss) * 365;
  const cost = installedKw * o.costPerKw;
  const subsidy = o.subsidy ? suryaGharSubsidy(installedKw) : 0;
  const net = cost - subsidy;
  let saved = 0;
  let payback = Infinity;
  const rows: { year: number; saving: number; cumulative: number }[] = [];
  for (let y = 1; y <= (o.years ?? 25); y++) {
    // Panels lose about 0.5% output a year; tariffs rise
    const s = yearlyUnits * (1 - 0.005 * (y - 1)) * o.tariff * (1 + (o.tariffRise ?? 0) / 100) ** (y - 1);
    saved += s;
    if (payback === Infinity && saved >= net) payback = y - 1 + (net - (saved - s)) / s;
    rows.push({ year: y, saving: s, cumulative: saved });
  }
  return { kw, panels, installedKw, roofSqft: installedKw * 100, yearlyUnits, cost, subsidy, net, firstYearSaving: rows[0]?.saving ?? 0, payback, lifetimeSaving: saved, rows };
}

/** Slabbed tariff from text like "100@3.5, 200@5.2, above@7" (first 100 units at 3.5, next 200 at 5.2, rest at 7) */
export function parseSlabs(text: string): { upTo: number; rate: number }[] | null {
  const parts = text.split(/[,\n;]+/).map((p) => p.trim()).filter(Boolean);
  const slabs: { upTo: number; rate: number }[] = [];
  for (const p of parts) {
    const m = p.match(/^(above|rest|\d+(?:\.\d+)?)\s*@\s*(\d+(?:\.\d+)?)$/i);
    if (!m) return null;
    slabs.push({ upTo: /^\d/.test(m[1]) ? Number(m[1]) : Infinity, rate: Number(m[2]) });
  }
  return slabs.length ? slabs : null;
}
/** Each slab size applies in turn (100, then the next 200...) */
export function slabCharge(units: number, slabs: { upTo: number; rate: number }[]) {
  let left = units;
  const rows: { units: number; rate: number; amount: number }[] = [];
  for (const s of slabs) {
    if (left <= 0) break;
    const u = Math.min(left, s.upTo);
    rows.push({ units: u, rate: s.rate, amount: u * s.rate });
    left -= u;
  }
  if (left > 0 && rows.length) rows.push({ units: left, rate: slabs[slabs.length - 1].rate, amount: left * slabs[slabs.length - 1].rate });
  return { energy: rows.reduce((s, r) => s + r.amount, 0), rows };
}

/** Emission factors (kg CO₂e). Grid: CEA India average; fuels: combustion; flights: per passenger-km */
export const EMISSION = { gridKwh: 0.72, petrolL: 2.31, dieselL: 2.68, lpgKg: 2.98, cngKg: 2.75, flightKm: 0.15, meatMeal: 3.0 };
export function carbonFootprint(o: { kwhMonth: number; petrolLMonth: number; dieselLMonth: number; lpgCylindersYear: number; flightKmYear: number; meatMealsWeek: number; people: number }) {
  const parts = {
    Electricity: o.kwhMonth * 12 * EMISSION.gridKwh,
    Petrol: o.petrolLMonth * 12 * EMISSION.petrolL,
    Diesel: o.dieselLMonth * 12 * EMISSION.dieselL,
    'Cooking gas': o.lpgCylindersYear * 14.2 * EMISSION.lpgKg,
    Flights: o.flightKmYear * EMISSION.flightKm,
    'Meat meals': o.meatMealsWeek * 52 * EMISSION.meatMeal,
  };
  const total = Object.values(parts).reduce((s, v) => s + v, 0);
  return { parts, total, perPerson: total / Math.max(1, o.people) };
}

// ---------- Electrical ----------

export type Circuit = 'dc' | 'single' | 'three';
export const ampsFromWatts = (w: number, v: number, circuit: Circuit, pf = 1) => (circuit === 'dc' ? w / v : circuit === 'single' ? w / (v * pf) : w / (Math.sqrt(3) * v * pf));
export const wattsFromAmps = (a: number, v: number, circuit: Circuit, pf = 1) => (circuit === 'dc' ? a * v : circuit === 'single' ? a * v * pf : Math.sqrt(3) * a * v * pf);

/** Ohm's law from any two of voltage, current, resistance and power */
export function ohmsLaw(o: { v?: number; i?: number; r?: number; p?: number }) {
  const known = (['v', 'i', 'r', 'p'] as const).filter((k) => o[k] !== undefined);
  if (known.length !== 2) return null;
  let { v, i, r, p } = o;
  const k = known.join('');
  if (k === 'vi') [r, p] = [v! / i!, v! * i!];
  else if (k === 'vr') [i, p] = [v! / r!, (v! * v!) / r!];
  else if (k === 'vp') [i, r] = [p! / v!, (v! * v!) / p!];
  else if (k === 'ir') [v, p] = [i! * r!, i! * i! * r!];
  else if (k === 'ip') [v, r] = [p! / i!, p! / (i! * i!)];
  else [v, i] = [Math.sqrt(p! * r!), Math.sqrt(p! / r!)];
  return { v: v!, i: i!, r: r!, p: p! };
}

export function inverterBackup(o: { batteryAh: number; batteryV: number; batteries: number; loadW: number; efficiencyPct: number; dodPct: number; pf?: number }) {
  const wh = o.batteryAh * o.batteryV * o.batteries;
  const usable = (wh * (o.dodPct / 100) * o.efficiencyPct) / 100;
  const hours = o.loadW ? usable / o.loadW : Infinity;
  const inverterVa = (o.loadW / (o.pf ?? 0.8)) * 1.25;
  return { wh, usable, hours, inverterVa };
}

// ---------- Logistics ----------

export interface Box {
  l: number;
  w: number;
  h: number;
  qty: number;
  kg: number;
}
export function shipmentVolume(boxes: Box[], divisor: number) {
  const cbm = boxes.reduce((s, b) => s + (b.l * b.w * b.h * b.qty) / 1e6, 0);
  const actual = boxes.reduce((s, b) => s + b.kg * b.qty, 0);
  const volumetric = (cbm * 1e6) / divisor;
  return { cbm, actual, volumetric, chargeable: Math.max(actual, volumetric), cft: cbm * 35.3147, pieces: boxes.reduce((s, b) => s + b.qty, 0) };
}
/** Usable volume and payload of standard containers */
export const CONTAINERS: [string, number, number][] = [
  ['20 ft standard', 28, 21700],
  ['40 ft standard', 58, 26500],
  ['40 ft high cube', 68, 26300],
];
/** Typical Indian goods vehicles: payload (kg) and cargo volume (m³) - real figures vary by model */
export const TRUCKS: [string, number, number][] = [
  ['Tata Ace / mini truck (7-8 ft)', 750, 4],
  ['Pickup (8-9 ft)', 1500, 6],
  ['14 ft truck (LCV)', 4000, 20],
  ['17 ft truck', 5000, 26],
  ['19 ft truck', 7000, 32],
  ['22 ft truck', 9000, 40],
  ['32 ft single-axle container', 7000, 58],
  ['32 ft multi-axle container', 15000, 58],
];
export function trucksNeeded(kg: number, cbm: number) {
  return TRUCKS.map(([name, payload, vol]) => ({ name, payload, vol, count: Math.max(Math.ceil(kg / payload - 1e-9), Math.ceil(cbm / vol - 1e-9), 1), byWeight: kg / payload >= cbm / vol }));
}

// ---------- Agriculture ----------

export const SQM_PER = { acre: 4046.8564224, hectare: 10000, guntha: 101.17141056 } as const;
export type AreaUnit = keyof typeof SQM_PER;

/** Seed rate (kg) for an area from spacing, seeds per hill, test weight and germination */
export function seedRate(o: { sqm: number; rowCm: number; plantCm: number; seedsPerHill: number; testWeightG: number; germinationPct: number; purityPct?: number }) {
  const plants = (o.sqm * 10000) / (o.rowCm * o.plantCm);
  const seeds = plants * o.seedsPerHill;
  const kg = (seeds * o.testWeightG) / 1000 / 1000 / ((o.germinationPct / 100) * ((o.purityPct ?? 100) / 100));
  return { plants, seeds, kg };
}

/** Bags of urea, DAP and MOP for an N:P:K dose (kg per hectare) - DAP supplies all the P and some N */
export const FERTILIZER = { urea: { n: 46, bagKg: 45 }, dap: { n: 18, p: 46, bagKg: 50 }, mop: { k: 60, bagKg: 50 } };
export function fertilizerPlan(o: { n: number; p: number; k: number; hectares: number }) {
  const dap = (o.p / FERTILIZER.dap.p) * 100;
  const nFromDap = (dap * FERTILIZER.dap.n) / 100;
  const urea = (Math.max(0, o.n - nFromDap) / FERTILIZER.urea.n) * 100;
  const mop = (o.k / FERTILIZER.mop.k) * 100;
  const scale = (kgPerHa: number, bag: number) => ({ perHa: kgPerHa, total: kgPerHa * o.hectares, bags: (kgPerHa * o.hectares) / bag });
  return { urea: scale(urea, FERTILIZER.urea.bagKg), dap: scale(dap, FERTILIZER.dap.bagKg), mop: scale(mop, FERTILIZER.mop.bagKg), nFromDap, extraN: Math.max(0, nFromDap - o.n) };
}

export function dripPlan(o: { sqm: number; rowM: number; dripperM: number; lph: number; hours: number }) {
  const drippers = Math.floor(o.sqm / (o.rowM * o.dripperM));
  const flowLph = drippers * o.lph;
  const lateralM = o.sqm / o.rowM;
  return { drippers, flowLph, dailyLitres: flowLph * o.hours, lateralM, mmPerDay: (flowLph * o.hours) / o.sqm };
}

// ---------- Everyday ----------

/** Split an amount in proportion to weights (2 means twice the share of 1) */
export function splitByWeights(total: number, weights: number[]) {
  const sum = weights.reduce((s, w) => s + w, 0);
  return weights.map((w) => (total * w) / sum);
}

export function weddingPlan(o: { items: [string, number][]; guests: number; perPlate: number; years: number; ratePct: number; inflationPct: number; saved: number }) {
  const catering = o.guests * o.perPlate;
  const items: [string, number][] = [['Catering', catering], ...o.items];
  const today = items.reduce((s, [, v]) => s + v, 0);
  const future = today * (1 + o.inflationPct / 100) ** o.years;
  const savedGrown = o.saved * (1 + o.ratePct / 100) ** o.years;
  const gap = Math.max(0, future - savedGrown);
  // Monthly SIP that grows to the gap
  const one = o.years > 0 ? sip(1, o.ratePct, o.years).value : 0;
  return { items, today, future, perGuest: today / Math.max(1, o.guests), monthly: one ? gap / one : gap, gap };
}

/** A playful, deterministic "love score" from two names - same names always give the same score */
export function loveScore(a: string, b: string) {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  const [x, y] = [norm(a), norm(b)].sort();
  let h = 2166136261;
  for (const c of `${x}+${y}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return 40 + (h % 61);
}
