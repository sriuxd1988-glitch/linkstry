/**
 * Home, construction, electrical, vehicle and everyday maths for Batch N5. Pure functions, unit-tested.
 * Material factors follow common Indian site practice (IS 456 nominal mixes, IS modular bricks); they are estimates.
 */

export const CFT_PER_M3 = 35.3147;
export const SQFT_PER_M2 = 10.7639;

// ---------- Concrete ----------

/** Nominal mixes cement : sand : aggregate (IS 456) */
export const CONCRETE_MIXES: Record<string, { label: string; ratio: [number, number, number] }> = {
  M10: { label: 'M10 (1 : 3 : 6) - PCC, levelling', ratio: [1, 3, 6] },
  M15: { label: 'M15 (1 : 2 : 4) - floors, footpaths', ratio: [1, 2, 4] },
  M20: { label: 'M20 (1 : 1.5 : 3) - slabs, beams, columns', ratio: [1, 1.5, 3] },
  M25: { label: 'M25 (1 : 1 : 2) - heavier structural work', ratio: [1, 1, 2] },
};
export const CEMENT_KG_PER_M3 = 1440;
export const CEMENT_BAG_KG = 50;
/** Dry materials shrink when mixed with water, so about 54% more dry volume is needed */
export const DRY_VOLUME_FACTOR = 1.54;

export function concreteMaterials(wetM3: number, mix: keyof typeof CONCRETE_MIXES | string, wastePct = 0, wcRatio = 0.5) {
  const [c, s, a] = CONCRETE_MIXES[mix].ratio;
  const total = c + s + a;
  const dry = wetM3 * DRY_VOLUME_FACTOR * (1 + wastePct / 100);
  const cementM3 = (dry * c) / total;
  const cementKg = cementM3 * CEMENT_KG_PER_M3;
  return { wet: wetM3, dry, cementKg, bags: cementKg / CEMENT_BAG_KG, sandM3: (dry * s) / total, aggregateM3: (dry * a) / total, waterL: cementKg * wcRatio };
}

// ---------- Bricks ----------

export const BRICKS: Record<string, { label: string; mm: [number, number, number] }> = {
  modular: { label: 'Modular (190 × 90 × 90 mm)', mm: [190, 90, 90] },
  traditional: { label: 'Traditional (230 × 110 × 70 mm)', mm: [230, 110, 70] },
  'fly-ash': { label: 'Fly ash (230 × 110 × 75 mm)', mm: [230, 110, 75] },
  'aac-600': { label: 'AAC block (600 × 200 × 200 mm)', mm: [600, 200, 200] },
};

/** Bricks and mortar for a wall; joints are added to each brick dimension */
export function brickwork(o: { lengthM: number; heightM: number; thicknessM: number; openingsM2: number; brick: string; jointMm: number; mortar: [number, number]; wastePct: number }) {
  const [l, w, h] = BRICKS[o.brick].mm.map((d) => d / 1000);
  const j = o.jointMm / 1000;
  const wall = Math.max(0, o.lengthM * o.heightM - o.openingsM2) * o.thicknessM;
  const perM3 = 1 / ((l + j) * (w + j) * (h + j));
  const bricks = wall * perM3;
  const mortarWet = Math.max(0, wall - bricks * l * w * h);
  // Dry mortar is about a third more than the wet volume
  const mortarDry = mortarWet * 1.33;
  const [mc, ms] = o.mortar;
  const cementKg = ((mortarDry * mc) / (mc + ms)) * CEMENT_KG_PER_M3;
  return { wall, perM3, bricks: bricks * (1 + o.wastePct / 100), mortarWet, cementKg, bags: cementKg / CEMENT_BAG_KG, sandM3: (mortarDry * ms) / (mc + ms) };
}

// ---------- Tiles and paint ----------

export function tiles(o: { areaM2: number; tileMm: [number, number]; gapMm: number; wastePct: number; perBox?: number }) {
  const tileM2 = ((o.tileMm[0] + o.gapMm) / 1000) * ((o.tileMm[1] + o.gapMm) / 1000);
  const exact = o.areaM2 / tileM2;
  const count = Math.ceil(exact * (1 + o.wastePct / 100) - 1e-9);
  return { tileM2, exact, count, boxes: o.perBox ? Math.ceil(count / o.perBox) : undefined };
}

export function paint(o: { wallSqft: number; ceilingSqft: number; coats: number; sqftPerLitre: number; primer: boolean }) {
  const area = o.wallSqft + o.ceilingSqft;
  const litres = (area * o.coats) / o.sqftPerLitre;
  // Primer typically covers a bit more per litre; one coat
  const primerL = o.primer ? area / (o.sqftPerLitre * 1.1) : 0;
  return { area, litres, primerL };
}
/** Fewest cans to buy for a volume (greedy from the largest, then trims the overshoot) */
export function cans(litres: number, sizes = [20, 10, 4, 1]) {
  const out: Record<number, number> = {};
  let left = Math.ceil(litres * 10) / 10;
  for (const s of sizes) {
    const k = Math.floor(left / s);
    if (k) out[s] = k;
    left -= k * s;
  }
  if (left > 0) {
    const smallest = sizes[sizes.length - 1];
    out[smallest] = (out[smallest] ?? 0) + Math.ceil(left / smallest);
  }
  return out;
}

// ---------- Stairs ----------

export function stairs(o: { riseMm: number; maxRiserMm: number; treadMm: number; widthMm: number }) {
  const risers = Math.ceil(o.riseMm / o.maxRiserMm - 1e-9);
  const riser = o.riseMm / risers;
  const treads = risers - 1;
  const run = treads * o.treadMm;
  const angle = (Math.atan2(o.riseMm, run) * 180) / Math.PI;
  const stringer = Math.hypot(o.riseMm, run);
  const comfort = 2 * riser + o.treadMm;
  return { risers, riser, treads, run, angle, stringer, comfort, comfortable: comfort >= 550 && comfort <= 700, steep: angle > 42 };
}

// ---------- AC sizing ----------

export type Climate = 'mild' | 'hot' | 'very-hot';
/**
 * Cooling load estimate in BTU/hour; 12,000 BTU/h = 1 ton. Calibrated to Indian sizing practice
 * (about 1 ton per 120-150 sq ft in hot cities), which is far higher than US rules of thumb because of
 * hotter summers, concrete roofs and less insulation.
 */
export function acLoad(o: { areaSqft: number; heightFt: number; climate: Climate; sunny: boolean; topFloor: boolean; people: number; kitchen: boolean }) {
  const perSqft = { mild: 60, hot: 80, 'very-hot': 100 }[o.climate];
  let btu = o.areaSqft * perSqft * (o.heightFt / 10);
  if (o.sunny) btu *= 1.1;
  if (o.topFloor) btu *= 1.15;
  btu += Math.max(0, o.people - 2) * 600;
  if (o.kitchen) btu += 4000;
  const tons = btu / 12000;
  const sizes = [0.75, 1, 1.5, 2, 2.5, 3];
  return { btu, tons, recommend: sizes.find((s) => s >= tons - 0.05) ?? Math.ceil(tons * 2) / 2 };
}

// ---------- Electrical ----------

/** Resistivity in Ω·mm²/m at 20 °C */
export const RESISTIVITY = { copper: 0.0172, aluminium: 0.0282 };
export const CABLE_SIZES = [1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120];

export function voltageDrop(o: { amps: number; lengthM: number; mm2: number; material: 'copper' | 'aluminium'; phase: 'single' | 'three'; volts: number }) {
  const rho = RESISTIVITY[o.material];
  const k = o.phase === 'single' ? 2 : Math.sqrt(3);
  const drop = (k * o.lengthM * o.amps * rho) / o.mm2;
  return { drop, pct: (drop / o.volts) * 100, atLoad: o.volts - drop };
}
export function minCableSize(o: Omit<Parameters<typeof voltageDrop>[0], 'mm2'> & { maxPct: number }) {
  return CABLE_SIZES.find((s) => voltageDrop({ ...o, mm2: s }).pct <= o.maxPct) ?? null;
}

export const COLOURS = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'] as const;
export const MULTIPLIER: Record<string, number> = { black: 1, brown: 10, red: 100, orange: 1e3, yellow: 1e4, green: 1e5, blue: 1e6, violet: 1e7, grey: 1e8, white: 1e9, gold: 0.1, silver: 0.01 };
export const TOLERANCE: Record<string, number> = { brown: 1, red: 2, green: 0.5, blue: 0.25, violet: 0.1, grey: 0.05, gold: 5, silver: 10, none: 20 };
export const TEMPCO: Record<string, number> = { black: 250, brown: 100, red: 50, orange: 15, yellow: 25, blue: 10, violet: 5 };

export function resistorValue(digits: string[], multiplier: string) {
  const d = digits.map((c) => COLOURS.indexOf(c as (typeof COLOURS)[number]));
  if (d.some((x) => x < 0)) return null;
  return Number(d.join('')) * MULTIPLIER[multiplier];
}
/** Colour bands for a resistance (4-band: 2 digits; 5-band: 3 digits) */
export function resistorBands(ohms: number, digits: 2 | 3) {
  if (ohms <= 0) return null;
  let exp = Math.floor(Math.log10(ohms)) - (digits - 1);
  let sig = Math.round(ohms / 10 ** exp);
  if (sig >= 10 ** digits) {
    sig /= 10;
    exp += 1;
  }
  if (exp < -2 || exp > 9) return null;
  const mult = Object.entries(MULTIPLIER).find(([, v]) => Math.abs(Math.log10(v) - exp) < 1e-9)?.[0];
  if (!mult) return null;
  return { bands: [...String(sig).padStart(digits, '0')].map((c) => COLOURS[Number(c)]), multiplier: mult, value: sig * 10 ** exp };
}
export const formatOhms = (v: number) => (v >= 1e6 ? `${Number((v / 1e6).toPrecision(4))} MΩ` : v >= 1e3 ? `${Number((v / 1e3).toPrecision(4))} kΩ` : `${Number(v.toPrecision(4))} Ω`);

// ---------- Vehicles ----------

/** Tyre size like 185/65 R15: width (mm) / aspect ratio (%) R rim (inches) */
export function tyre(width: number, aspect: number, rim: number) {
  const sidewall = (width * aspect) / 100;
  const diameter = rim * 25.4 + 2 * sidewall;
  const circumference = Math.PI * diameter;
  return { sidewall, diameter, circumference, revsPerKm: 1e6 / circumference };
}

export const kwFromTorque = (nm: number, rpm: number) => (nm * rpm) / 9549.296596;
export const torqueFromKw = (kw: number, rpm: number) => (kw * 9549.296596) / rpm;
export const PS_PER_KW = 1.35962;
export const HP_PER_KW = 1.34102;

// ---------- Shoes ----------

/**
 * Shoe sizes from the shoe "last" length: UK = 3 × last (in) − 25 (adults), EU = 1.5 × last (cm),
 * US men = UK + 1, US women = UK + 2. Foot length is about 1.5 cm less than the last.
 */
export function shoeSizes(o: { system: 'uk' | 'us-men' | 'us-women' | 'eu' | 'cm'; size: number }) {
  let lastCm: number;
  if (o.system === 'cm') lastCm = o.size + 1.5;
  else if (o.system === 'eu') lastCm = o.size / 1.5;
  else {
    const uk = o.system === 'uk' ? o.size : o.system === 'us-men' ? o.size - 1 : o.size - 2;
    lastCm = ((uk + 25) / 3) * 2.54;
  }
  const uk = (lastCm / 2.54) * 3 - 25;
  const half = (v: number) => Math.round(v * 2) / 2;
  return { uk: half(uk), usMen: half(uk + 1), usWomen: half(uk + 2), eu: Math.round(lastCm * 1.5), footCm: Math.round((lastCm - 1.5) * 10) / 10 };
}

// ---------- Weather ----------

/** NWS heat index (Rothfusz regression with Steadman's simple formula below 80 °F), in °C */
export function heatIndexC(tempC: number, rh: number) {
  const T = (tempC * 9) / 5 + 32;
  let hi = 0.5 * (T + 61 + (T - 68) * 1.2 + rh * 0.094);
  if ((hi + T) / 2 >= 80) {
    hi = -42.379 + 2.04901523 * T + 10.14333127 * rh - 0.22475541 * T * rh - 0.00683783 * T * T - 0.05481717 * rh * rh + 0.00122874 * T * T * rh + 0.00085282 * T * rh * rh - 0.00000199 * T * T * rh * rh;
    if (rh < 13 && T >= 80 && T <= 112) hi -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
    else if (rh > 85 && T >= 80 && T <= 87) hi += ((rh - 85) / 10) * ((87 - T) / 5);
  }
  return ((hi - 32) * 5) / 9;
}
/** Dew point by the Magnus formula (b = 17.62, c = 243.12 °C) */
export function dewPointC(tempC: number, rh: number) {
  const g = Math.log(rh / 100) + (17.62 * tempC) / (243.12 + tempC);
  return (243.12 * g) / (17.62 - g);
}
/** Wind chill (Environment Canada / NWS 2001), °C; valid at or below 10 °C and above 4.8 km/h */
export const windChillC = (tempC: number, kmh: number) => 13.12 + 0.6215 * tempC - 11.37 * kmh ** 0.16 + 0.3965 * tempC * kmh ** 0.16;
export function heatRisk(hiC: number) {
  if (hiC < 27) return 'No heat stress';
  if (hiC < 32) return 'Caution - fatigue possible with long exposure';
  if (hiC < 41) return 'Extreme caution - heat cramps and exhaustion possible';
  if (hiC < 54) return 'Danger - heat exhaustion likely, heatstroke possible';
  return 'Extreme danger - heatstroke likely';
}

// ---------- Downloads ----------

/** Seconds to transfer a file: size in megabytes (decimal), speed in megabits per second */
export const downloadSeconds = (megabytes: number, mbps: number, overheadPct = 0) => (megabytes * 8) / (mbps * (1 - overheadPct / 100));
