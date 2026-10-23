import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, num, table } from '../define';

/**
 * Unit converters. Each linear converter maps unit -> size in a base unit.
 * Unit keys must match the tool's processorConfig.units in the catalog.
 */

export const UNITS = {
  // metres
  length: {
    nm: 1e-9,
    'µm': 1e-6,
    mm: 0.001,
    cm: 0.01,
    m: 1,
    km: 1000,
    thou: 0.0000254,
    in: 0.0254,
    ft: 0.3048,
    yd: 0.9144,
    mi: 1609.344,
    nmi: 1852,
  },
  memory: {
    bit: 1 / 8,
    Kbit: 1e3 / 8,
    Mbit: 1e6 / 8,
    Gbit: 1e9 / 8,
    B: 1,
    KB: 1e3,
    MB: 1e6,
    GB: 1e9,
    TB: 1e12,
    PB: 1e15,
    KiB: 1024,
    MiB: 1024 ** 2,
    GiB: 1024 ** 3,
    TiB: 1024 ** 4,
    PiB: 1024 ** 5,
  },
  // metres per second
  speed: {
    'm/s': 1,
    'km/h': 1000 / 3600,
    mph: 1609.344 / 3600,
    kn: 1852 / 3600,
    'ft/s': 0.3048,
    'km/s': 1000,
    mach: 343,
  },
  // grams
  weight: {
    mg: 0.001,
    g: 1,
    kg: 1000,
    t: 1e6,
    ct: 0.2,
    gr: 0.06479891,
    oz: 28.349523125,
    ozt: 31.1034768,
    lb: 453.59237,
    st: 6350.29318,
    'us-ton': 907184.74,
    'uk-ton': 1016046.9088,
  },

  // square metres
  area: {
    'mm²': 1e-6,
    'cm²': 1e-4,
    'm²': 1,
    ha: 1e4,
    'km²': 1e6,
    'in²': 0.00064516,
    'ft²': 0.09290304,
    'yd²': 0.83612736,
    ac: 4046.8564224,
    'mi²': 2589988.110336,
    cent: 40.468564224,
    guntha: 101.17141056,
  },
  // litres
  volume: {
    mL: 0.001,
    cL: 0.01,
    dL: 0.1,
    L: 1,
    'm³': 1000,
    'tsp': 0.005,
    'tbsp': 0.015,
    'metric cup': 0.25,
    'US tsp': 0.00492892159375,
    'US tbsp': 0.01478676478125,
    'US fl oz': 0.0295735295625,
    'US cup': 0.2365882365,
    'US pt': 0.473176473,
    'US qt': 0.946352946,
    'US gal': 3.785411784,
    'UK fl oz': 0.0284130625,
    'UK pt': 0.56826125,
    'UK qt': 1.1365225,
    'UK gal': 4.54609,
    'in³': 0.016387064,
    'ft³': 28.316846592,
    bbl: 158.987294928,
  },
  // seconds
  time: {
    ns: 1e-9,
    'µs': 1e-6,
    ms: 0.001,
    s: 1,
    min: 60,
    h: 3600,
    day: 86400,
    week: 604800,
    // Average Gregorian month and year (365.2425 days)
    month: 2629746,
    year: 31556952,
    decade: 315569520,
    century: 3155695200,
  },
  // pascals
  pressure: {
    Pa: 1,
    hPa: 100,
    kPa: 1000,
    MPa: 1e6,
    bar: 1e5,
    mbar: 100,
    atm: 101325,
    psi: 6894.757293168361,
    ksi: 6894757.293168361,
    mmHg: 133.322387415,
    inHg: 3386.388640341,
    torr: 101325 / 760,
    'kgf/cm²': 98066.5,
    inH2O: 249.08891,
  },
  // joules
  energy: {
    J: 1,
    kJ: 1000,
    MJ: 1e6,
    GJ: 1e9,
    cal: 4.184,
    kcal: 4184,
    Wh: 3600,
    kWh: 3.6e6,
    MWh: 3.6e9,
    BTU: 1055.05585262,
    therm: 105505585.262,
    'ft·lbf': 1.3558179483314004,
    eV: 1.602176634e-19,
    erg: 1e-7,
  },
  // watts
  power: {
    mW: 0.001,
    W: 1,
    kW: 1000,
    MW: 1e6,
    GW: 1e9,
    hp: 745.6998715822702,
    PS: 735.49875,
    'BTU/h': 0.2930710701722222,
    'kcal/h': 4184 / 3600,
    'ft·lbf/s': 1.3558179483314004,
    'TR': 3516.8528420667,
  },
  // hertz
  frequency: {
    Hz: 1,
    kHz: 1e3,
    MHz: 1e6,
    GHz: 1e9,
    THz: 1e12,
    rpm: 1 / 60,
    'rad/s': 1 / (2 * Math.PI),
    'deg/s': 1 / 360,
  },
  // degrees
  angle: {
    deg: 1,
    rad: 180 / Math.PI,
    grad: 0.9,
    arcmin: 1 / 60,
    arcsec: 1 / 3600,
    turn: 360,
    mil: 360 / 6400,
  },
  // newton metres
  torque: {
    'N·m': 1,
    'kN·m': 1000,
    'N·cm': 0.01,
    'kgf·m': 9.80665,
    'kgf·cm': 0.0980665,
    'lbf·ft': 1.3558179483314004,
    'lbf·in': 0.1129848290276167,
    'ozf·in': 0.007061551814226,
  },
  // cubic metres per second
  flow: {
    'mL/min': 1e-6 / 60,
    'L/s': 0.001,
    'L/min': 0.001 / 60,
    'L/h': 0.001 / 3600,
    'm³/s': 1,
    'm³/min': 1 / 60,
    'm³/h': 1 / 3600,
    'US gpm': 0.003785411784 / 60,
    'US gph': 0.003785411784 / 3600,
    'UK gpm': 0.00454609 / 60,
    'CFM': 0.028316846592 / 60,
    'ft³/s': 0.028316846592,
  },
  // lux
  illuminance: {
    lx: 1,
    klx: 1000,
    fc: 10.763910416709722,
    ph: 10000,
    nox: 0.001,
  },
  // amperes
  current: {
    nA: 1e-9,
    'µA': 1e-6,
    mA: 0.001,
    A: 1,
    kA: 1000,
    abA: 10,
    statA: 3.3356409519815204e-10,
  },
  // volts
  voltage: {
    nV: 1e-9,
    'µV': 1e-6,
    mV: 0.001,
    V: 1,
    kV: 1000,
    MV: 1e6,
    abV: 1e-8,
    statV: 299.792458,
  },
  // coulombs
  charge: {
    e: 1.602176634e-19,
    nC: 1e-9,
    'µC': 1e-6,
    mC: 0.001,
    C: 1,
    mAh: 3.6,
    Ah: 3600,
    F: 96485.33212,
  },
  // plain ratio
  ratio: {
    fraction: 1,
    '%': 0.01,
    '‰': 0.001,
    '‱': 1e-4,
    ppm: 1e-6,
    ppb: 1e-9,
    ppt: 1e-12,
  },
  // bits per second
  datarate: {
    'bit/s': 1,
    'kbit/s': 1e3,
    'Mbit/s': 1e6,
    'Gbit/s': 1e9,
    'Tbit/s': 1e12,
    'B/s': 8,
    'kB/s': 8e3,
    'MB/s': 8e6,
    'GB/s': 8e9,
    'KiB/s': 8 * 1024,
    'MiB/s': 8 * 1024 ** 2,
    'GiB/s': 8 * 1024 ** 3,
  },
} as const;

const round = (n: number) => parseFloat(n.toPrecision(12));

/** Readable number: up to `digits` significant digits, scientific notation for extremes */
export function formatNumber(n: number, digits = 8): string {
  if (!Number.isFinite(n)) return '∞';
  if (n === 0) return '0';
  const abs = Math.abs(n);
  if (abs >= 1e15 || abs < 1e-6) return n.toExponential(Math.min(digits, 6) - 1).replace(/\.?0+e/, 'e');
  // Never round away whole-number digits (123,456,789 bytes must not become 123,456,790)
  if (abs >= 1) {
    const intDigits = Math.floor(Math.log10(abs)) + 1;
    return n.toLocaleString('en-US', { maximumFractionDigits: Math.max(0, digits - intDigits) });
  }
  return parseFloat(n.toPrecision(digits)).toLocaleString('en-US', { maximumFractionDigits: 20 });
}

/** "1 kg = 2.20462 lb" and its inverse, for the chosen pair */
function formulaFor(factor: number, from: string, to: string) {
  return {
    Formula: factor >= 1 ? `${to} = ${from} × ${formatNumber(factor)}` : `${to} = ${from} ÷ ${formatNumber(1 / factor)}`,
    [`1 ${from}`]: `${formatNumber(factor)} ${to}`,
    [`1 ${to}`]: `${formatNumber(1 / factor)} ${from}`,
  };
}

const REFERENCE_VALUES = [1, 2, 5, 10, 20, 50, 100, 1000];

interface LinearOptions {
  /** Extra stats for this tool, given the value in the base unit */
  extras?: (base: number, value: number, from: string) => Record<string, string>;
  /** Values for the quick-reference chart (defaults to 1, 2, 5 ... 1000) */
  reference?: number[];
}

function linearConverter(units: Record<string, number>, opts: LinearOptions = {}) {
  const keys = Object.keys(units) as [string, ...string[]];
  return defineProcessor(
    z.object({ value: num(), fromUnit: z.enum(keys), toUnit: z.enum(keys) }),
    ({ value, fromUnit, toUnit }) => {
      const base = value * units[fromUnit];
      const results = Object.fromEntries(keys.map((u) => [u, round(base / units[u])]));
      const factor = units[fromUnit] / units[toUnit];
      return {
        result: `${value} ${fromUnit} = ${formatNumber(results[toUnit], 12)} ${toUnit}`,
        value: results[toUnit],
        results,
        stats: { ...formulaFor(factor, fromUnit, toUnit), ...(opts.extras?.(base, value, fromUnit) ?? {}) },
        table: table(
          [fromUnit, toUnit],
          (opts.reference ?? REFERENCE_VALUES).map((v) => [`${formatNumber(v)} ${fromUnit}`, `${formatNumber(round(v * factor))} ${toUnit}`])
        ),
      };
    }
  );
}

// ---------- Tool-specific extras ----------

/** 1.8 m -> 5 ft 10.87 in */
export function feetInches(metres: number): string {
  const totalIn = Math.abs(metres) / 0.0254;
  let ft = Math.floor(totalIn / 12);
  let inches = Math.round((totalIn - ft * 12) * 100) / 100;
  if (inches >= 12) {
    ft += 1;
    inches -= 12;
  }
  return `${metres < 0 ? '-' : ''}${ft} ft ${formatNumber(inches, 4)} in (${ft}′ ${Math.round(inches)}″)`;
}

/** 75 kg -> 11 st 11.3 lb */
export function stoneAndPounds(grams: number): string {
  const lb = grams / 453.59237;
  const st = Math.floor(lb / 14);
  return `${st} st ${formatNumber(Math.round((lb - st * 14) * 10) / 10, 4)} lb`;
}

export function poundsAndOunces(grams: number): string {
  const oz = grams / 28.349523125;
  const lb = Math.floor(oz / 16);
  return `${lb} lb ${formatNumber(Math.round((oz - lb * 16) * 10) / 10, 4)} oz`;
}

/** Running pace from a speed in m/s, as m:ss per km and per mile */
export function pace(ms: number): { perKm: string; perMile: string } | null {
  if (ms <= 0) return null;
  const fmt = (secs: number) => {
    if (secs >= 360000) return '—';
    const total = Math.round(secs);
    const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
  };
  return { perKm: `${fmt(1000 / ms)} min/km`, perMile: `${fmt(1609.344 / ms)} min/mile` };
}

/** How long a download of `bytes` takes at a line speed in Mbit/s */
function downloadTime(bytes: number, mbps: number): string {
  const secs = (bytes * 8) / (mbps * 1e6);
  if (secs < 1) return 'under a second';
  const t = Math.round(secs);
  const d = Math.floor(t / 86400), h = Math.floor((t % 86400) / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
  // Two most significant parts: "1 min 20 s", "2 h 13 min", "3 days 4 h"
  const parts = d ? [`${d} day${d === 1 ? '' : 's'}`, h && `${h} h`] : h ? [`${h} h`, m && `${m} min`] : m ? [`${m} min`, s && `${s} s`] : [`${s} s`];
  return parts.filter(Boolean).join(' ');
}

/** A length of time in seconds as "2 years 3 months", "4 h 12 min", "3.2 ms" */
export function humanDuration(seconds: number): string {
  const abs = Math.abs(seconds);
  if (abs === 0) return '0 s';
  if (abs < 1) return abs >= 1e-3 ? `${formatNumber(abs * 1e3, 4)} ms` : abs >= 1e-6 ? `${formatNumber(abs * 1e6, 4)} µs` : `${formatNumber(abs * 1e9, 4)} ns`;
  const parts: [number, string][] = [
    [31556952, 'year'],
    [2629746, 'month'],
    [86400, 'day'],
    [3600, 'h'],
    [60, 'min'],
    [1, 's'],
  ];
  const out: string[] = [];
  let rest = abs;
  for (const [size, name] of parts) {
    const n = Math.floor(rest / size + 1e-9);
    if (n) {
      // Words get plurals (2 days); abbreviations do not (2 h)
      out.push(['year', 'month', 'day'].includes(name) ? `${n.toLocaleString('en-US')} ${name}${n === 1 ? '' : 's'}` : `${n.toLocaleString('en-US')} ${name}`);
      rest -= n * size;
    }
    if (out.length === 2) break;
  }
  return (seconds < 0 ? '−' : '') + (out.join(' ') || `${formatNumber(abs, 4)} s`);
}

// ---------- Fuel economy (L/100 km is the inverse of distance per volume) ----------

const FUEL: Record<string, { toKmPerL: (v: number) => number; fromKmPerL: (k: number) => number }> = {
  'L/100km': { toKmPerL: (v) => 100 / v, fromKmPerL: (k) => 100 / k },
  'km/L': { toKmPerL: (v) => v, fromKmPerL: (k) => k },
  'mpg (US)': { toKmPerL: (v) => (v * 1.609344) / 3.785411784, fromKmPerL: (k) => (k * 3.785411784) / 1.609344 },
  'mpg (UK)': { toKmPerL: (v) => (v * 1.609344) / 4.54609, fromKmPerL: (k) => (k * 4.54609) / 1.609344 },
  'mi/L': { toKmPerL: (v) => v * 1.609344, fromKmPerL: (k) => k / 1.609344 },
};

export function convertFuel(value: number, from: string, to: string): number {
  return FUEL[to].fromKmPerL(FUEL[from].toKmPerL(value));
}

// ---------- Temperature ----------

// Temperature is affine, so convert through Kelvin
const TO_KELVIN: Record<string, (v: number) => number> = {
  C: (v) => v + 273.15,
  F: (v) => ((v - 32) * 5) / 9 + 273.15,
  K: (v) => v,
  R: (v) => (v * 5) / 9,
  Re: (v) => (v * 5) / 4 + 273.15,
};
const FROM_KELVIN: Record<string, (k: number) => number> = {
  C: (k) => k - 273.15,
  F: (k) => ((k - 273.15) * 9) / 5 + 32,
  K: (k) => k,
  R: (k) => (k * 9) / 5,
  Re: (k) => ((k - 273.15) * 4) / 5,
};
// Size of one degree in kelvin, for converting differences (a 10 °C rise = an 18 °F rise)
const DEGREE_SIZE: Record<string, number> = { C: 1, F: 5 / 9, K: 1, R: 5 / 9, Re: 5 / 4 };
const TEMP_FORMULAS: Record<string, string> = {
  'C>F': '°F = °C × 9/5 + 32',
  'F>C': '°C = (°F − 32) × 5/9',
  'C>K': 'K = °C + 273.15',
  'K>C': '°C = K − 273.15',
  'F>K': 'K = (°F − 32) × 5/9 + 273.15',
  'K>F': '°F = (K − 273.15) × 9/5 + 32',
  'K>R': '°R = K × 9/5',
  'R>K': 'K = °R × 5/9',
  'F>R': '°R = °F + 459.67',
  'R>F': '°F = °R − 459.67',
  'C>Re': '°Ré = °C × 4/5',
  'Re>C': '°C = °Ré × 5/4',
};
const TEMP_REFERENCE: [string, number][] = [
  ['Absolute zero', 0],
  ['Water freezes', 273.15],
  ['Cool room', 291.15],
  ['Room temperature', 294.15],
  ['Body temperature', 310.15],
  ['Hot day', 313.15],
  ['Water boils (sea level)', 373.15],
  ['Oven (moderate)', 453.15],
];
const tempUnit = z.enum(['C', 'F', 'K', 'R', 'Re']);
const symbol = (u: string) => (u === 'K' ? 'K' : u === 'Re' ? '°Ré' : `°${u}`);

export const processors: ProcessorMap = {
  'length-converter': linearConverter(UNITS.length, {
    extras: (m) => ({
      'In feet and inches': feetInches(m),
    }),
  }),

  'memory-storage-converter': linearConverter(UNITS.memory, {
    reference: [1, 10, 100, 250, 500, 1000, 2000, 4000],
    extras: (bytes) => ({
      'Download at 10 Mbit/s': downloadTime(bytes, 10),
      'Download at 100 Mbit/s': downloadTime(bytes, 100),
      'Download at 1 Gbit/s': downloadTime(bytes, 1000),
    }),
  }),

  'speed-converter': linearConverter(UNITS.speed, {
    reference: [5, 10, 20, 30, 50, 60, 80, 100, 120],
    extras: (ms): Record<string, string> => {
      const p = pace(ms);
      return p ? { 'Running pace per km': p.perKm, 'Running pace per mile': p.perMile } : {};
    },
  }),

  'weight-converter': linearConverter(UNITS.weight, {
    extras: (g) => ({ 'In stone and pounds': stoneAndPounds(g), 'In pounds and ounces': poundsAndOunces(g) }),
  }),

  'area-converter': linearConverter(UNITS.area, {
    reference: [1, 10, 50, 100, 500, 1000, 5000, 10000],
    extras: (m2): Record<string, string> => (m2 > 0 ? { 'As a square': `${formatNumber(Math.sqrt(m2), 5)} m × ${formatNumber(Math.sqrt(m2), 5)} m (${formatNumber(Math.sqrt(m2) / 0.3048, 5)} ft per side)` } : {}),
  }),
  'volume-converter': linearConverter(UNITS.volume, { reference: [0.25, 0.5, 1, 2, 5, 10, 20, 100] }),
  'time-converter': linearConverter(UNITS.time, {
    reference: [1, 2, 5, 10, 24, 60, 100, 1000],
    extras: (secs) => ({ 'In everyday units': humanDuration(secs) }),
  }),
  'pressure-converter': linearConverter(UNITS.pressure, { reference: [1, 2, 5, 10, 30, 35, 50, 100] }),
  'energy-converter': linearConverter(UNITS.energy, {
    extras: (joules): Record<string, string> =>
      joules > 0 ? { 'Food energy': `${formatNumber(joules / 4184, 6)} kcal (Calories)`, 'Runs a 10 W LED bulb for': humanDuration(joules / 10) } : {},
  }),
  'power-converter': linearConverter(UNITS.power, {
    extras: (watts): Record<string, string> => (watts > 0 ? { 'Energy used in 1 hour': `${formatNumber(watts / 1000, 6)} kWh`, 'Energy used in 1 day': `${formatNumber((watts * 24) / 1000, 6)} kWh` } : {}),
  }),
  'frequency-converter': linearConverter(UNITS.frequency, {
    extras: (hz): Record<string, string> =>
      hz > 0 ? { 'Period (one cycle)': humanDuration(1 / hz), 'Radio wavelength': `${formatNumber(299792458 / hz, 5)} m`, 'Sound wavelength (in air)': `${formatNumber(343 / hz, 5)} m` } : {},
  }),
  'angle-converter': linearConverter(UNITS.angle, {
    reference: [1, 15, 30, 45, 60, 90, 180, 360],
    extras: (deg): Record<string, string> => {
      const norm = ((deg % 360) + 360) % 360;
      const out: Record<string, string> = { 'Normalised (0-360°)': `${formatNumber(norm, 8)}°` };
      if (deg > -90 && deg < 90) out['As a slope'] = `${formatNumber(Math.tan((deg * Math.PI) / 180) * 100, 6)}% grade`;
      return out;
    },
  }),
  'torque-converter': linearConverter(UNITS.torque, { reference: [1, 5, 10, 20, 50, 100, 200, 500] }),
  'flow-rate-converter': linearConverter(UNITS.flow, {
    extras: (m3s): Record<string, string> => (m3s > 0 ? { 'Fills 1,000 litres in': humanDuration(1 / m3s), 'Per day': `${formatNumber(m3s * 86400 * 1000, 6)} L` } : {}),
  }),
  'illuminance-converter': linearConverter(UNITS.illuminance, { reference: [1, 10, 50, 100, 300, 500, 1000, 10000] }),
  'current-converter': linearConverter(UNITS.current),
  'voltage-converter': linearConverter(UNITS.voltage, { reference: [1, 1.5, 3.3, 5, 12, 120, 230, 400] }),
  'charge-converter': linearConverter(UNITS.charge, {
    extras: (coulombs): Record<string, string> => (coulombs > 0 ? { 'Battery capacity': `${formatNumber(coulombs / 3.6, 6)} mAh`, 'Electrons': `${(coulombs / 1.602176634e-19).toExponential(4)}` } : {}),
  }),
  'parts-per-converter': linearConverter(UNITS.ratio, {
    reference: [1, 5, 10, 50, 100, 250, 500, 1000],
    extras: (fraction): Record<string, string> => (fraction > 0 && fraction <= 1 ? { 'In mg per litre of water (≈)': `${formatNumber(fraction * 1e6, 6)} mg/L`, 'One part in': formatNumber(1 / fraction, 6) } : {}),
  }),
  'data-transfer-rate-converter': linearConverter(UNITS.datarate, {
    reference: [1, 10, 25, 50, 100, 300, 500, 1000],
    extras: (bps): Record<string, string> => (bps > 0 ? { 'Download 1 GB in': humanDuration(8e9 / bps), 'Download a 4 GB movie in': humanDuration(32e9 / bps) } : {}),
  }),
  'fuel-economy-converter': defineProcessor(
    z.object({ value: num(), fromUnit: z.enum(Object.keys(FUEL) as [string, ...string[]]), toUnit: z.enum(Object.keys(FUEL) as [string, ...string[]]) }),
    ({ value, fromUnit, toUnit }) => {
      if (value <= 0) throw new ToolError('Enter a fuel economy above 0', 'INVALID_INPUT');
      const results = Object.fromEntries(Object.keys(FUEL).map((u) => [u, round(convertFuel(value, fromUnit, u))]));
      const reference = fromUnit === 'L/100km' ? [4, 5, 6, 7, 8, 10, 12, 15] : [10, 15, 20, 25, 30, 40, 50, 60];
      const l100 = results['L/100km'];
      return {
        result: `${value} ${fromUnit} = ${formatNumber(results[toUnit], 8)} ${toUnit}`,
        value: results[toUnit],
        results,
        stats: {
          Note: fromUnit === 'L/100km' || toUnit === 'L/100km' ? 'L/100 km is an inverse measure: lower is better, while mpg and km/L are higher-is-better' : 'Higher numbers mean better economy',
          'Fuel for 100 km': `${formatNumber(l100, 4)} L`,
          'Fuel for 100 miles': `${formatNumber((l100 * 1.609344) / 3.785411784, 4)} US gal / ${formatNumber((l100 * 1.609344) / 4.54609, 4)} UK gal`,
        },
        table: table([fromUnit, toUnit], reference.map((v) => [`${formatNumber(v)} ${fromUnit}`, `${formatNumber(round(convertFuel(v, fromUnit, toUnit)), 6)} ${toUnit}`])),
      };
    }
  ),

  'temperature-converter': defineProcessor(
    z.object({ value: num(), fromUnit: tempUnit, toUnit: tempUnit, mode: z.enum(['value', 'difference']).optional().default('value') }),
    ({ value, fromUnit, toUnit, mode }) => {
      const units = Object.keys(FROM_KELVIN);
      if (mode === 'difference') {
        // A difference has no zero point: only the size of the degree matters
        const kelvin = value * DEGREE_SIZE[fromUnit];
        const results = Object.fromEntries(units.map((u) => [u, round(kelvin / DEGREE_SIZE[u])]));
        return {
          result: `A change of ${value} ${symbol(fromUnit)} = a change of ${formatNumber(results[toUnit])} ${symbol(toUnit)}`,
          value: results[toUnit],
          results,
          stats: { Mode: 'Temperature difference', Formula: `Δ${symbol(toUnit)} = Δ${symbol(fromUnit)} × ${formatNumber(DEGREE_SIZE[fromUnit] / DEGREE_SIZE[toUnit])}` },
        };
      }
      const kelvin = TO_KELVIN[fromUnit](value);
      if (kelvin < -1e-9) throw new ToolError('That is below absolute zero (0 K, −273.15 °C, −459.67 °F) - nothing can be colder', 'BELOW_ABSOLUTE_ZERO');
      const results = Object.fromEntries(units.map((u) => [u, round(FROM_KELVIN[u](kelvin))]));
      const c = FROM_KELVIN.C(kelvin);
      const feel =
        c < -20 ? 'Extremely cold' : c < 0 ? 'Below freezing' : c < 10 ? 'Cold' : c < 18 ? 'Cool' : c < 25 ? 'Comfortable' : c < 30 ? 'Warm' : c < 40 ? 'Hot' : c < 100 ? 'Very hot' : 'Above the boiling point of water';
      return {
        result: `${value} ${symbol(fromUnit)} = ${formatNumber(results[toUnit])} ${symbol(toUnit)}`,
        value: results[toUnit],
        results,
        stats: {
          Formula: TEMP_FORMULAS[`${fromUnit}>${toUnit}`] ?? `Convert through kelvin (${symbol(fromUnit)} → K → ${symbol(toUnit)})`,
          ...(c > -100 && c < 200 ? { 'Feels like': feel } : {}),
        },
        table: table(
          ['Reference point', symbol(fromUnit), symbol(toUnit)],
          TEMP_REFERENCE.map(([label, k]) => [label, formatNumber(round(FROM_KELVIN[fromUnit](k)), 6), formatNumber(round(FROM_KELVIN[toUnit](k)), 6)])
        ),
      };
    }
  ),
};
