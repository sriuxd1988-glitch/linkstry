import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table } from '../define';
import { evaluate } from '@/lib/calc';
import { scientific } from '@/lib/math-tools';
import {
  area2d,
  baseOp,
  decOp,
  decToString,
  detectSequence,
  eliminate,
  fibonacci,
  halfLife,
  haversine,
  longDivision,
  matMul,
  parseDec,
  parseInBase,
  parseMatrix,
  slopeOf,
  solid,
  toBase,
  transpose,
  type BaseOp,
  type Matrix,
  type Shape2D,
  type Solid,
} from '@/lib/math-extra';
import { binomialPmf, chiSquareCdf, describe, fCdf, marginOfError, normalCdf, normalInv, pValue, sampleSize, tCdf, tInv, type Tails } from '@/lib/stats-math';

/**
 * Math and statistics calculators from the calculator.net comparison (Batch N3). Browser-side.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = -1e300, max = 1e300) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const text = (label: string) => z.string({ required_error: `Enter ${label}` }).trim().min(1, `Enter ${label}`);

/** Readable number: up to `sig` significant digits; scientific form when very large or small; never "−0" */
function f(v: number, sig = 10): string {
  if (!Number.isFinite(v)) return Number.isNaN(v) ? '-' : v > 0 ? '∞' : '−∞';
  if (Math.abs(v) < 1e-12) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-6) {
    const s = scientific(v, Math.min(sig, 8));
    return `${s.mantissa} × 10^${s.exponent}`;
  }
  return Number(v.toPrecision(sig)).toLocaleString('en-US', { maximumFractionDigits: 10 });
}
const pct = (v: number, d = 4) => `${Number(v.toFixed(d))}%`;
const prob = (p: number) => (p < 1e-4 && p > 0 ? p.toExponential(3) : Number(p.toFixed(6)).toString());
const numberList = (s: string, label: string) => {
  const parts = s.split(/[\s,;]+/).filter(Boolean);
  const vals = parts.map(Number);
  const bad = vals.findIndex((v) => !Number.isFinite(v));
  if (bad >= 0) throw new ToolError(`"${parts[bad]}" is not a number`, 'INVALID_INPUT');
  if (!vals.length) throw new ToolError(`Enter ${label}`, 'MISSING_INPUT');
  return vals;
};
const matrixText = (m: Matrix) => m.map((r) => r.map((v) => f(v, 8)).join('  ')).join(' ; ');

/** "y = 2x + 3", "y = 2x", "y = −4" */
function lineEquation(m: number, b: number) {
  const hasB = Math.abs(b) >= 1e-12;
  if (m === 0) return `y = ${hasB ? (b < 0 ? `−${f(-b)}` : f(b)) : '0'}`;
  return `y = ${f(m)}x${hasB ? ` ${b < 0 ? '−' : '+'} ${f(Math.abs(b))}` : ''}`;
}

/** Inputs every shape page shares; each shape uses some of them */
const dims = { a: opt(0), b: opt(0), c: opt(0), h: opt(0), r: opt(0), l: opt(0), w: opt(0), R: opt(0), n: opt(3, 1000), angle: opt(0, 360), unit: z.string().optional().default('cm') };
const NEED: Record<string, string[]> = {
  rectangle: ['a', 'b'],
  square: ['a'],
  triangle: ['b', 'h'],
  circle: ['r'],
  ellipse: ['a', 'b'],
  trapezoid: ['a', 'b', 'h'],
  parallelogram: ['b', 'h'],
  rhombus: ['a', 'b'],
  sector: ['r', 'angle'],
  polygon: ['n', 'a'],
  cube: ['a'],
  cuboid: ['l', 'w', 'h'],
  cylinder: ['r', 'h'],
  cone: ['r', 'h'],
  sphere: ['r'],
  hemisphere: ['r'],
  pyramid: ['l', 'w', 'h'],
  prism: ['a', 'b', 'c', 'l'],
  capsule: ['r', 'h'],
  frustum: ['R', 'r', 'h'],
};
function readDims(shape: string, o: Record<string, unknown>) {
  const d: Record<string, number> = {};
  for (const k of NEED[shape]) {
    const v = o[k] as number | undefined;
    if (!v || v <= 0) throw new ToolError('Enter every measurement for this shape (above 0)', 'MISSING_INPUT');
    d[k] = v;
  }
  // Optional extras (triangle sides for the perimeter, parallelogram side)
  for (const k of ['a', 'c']) if (o[k] && !(k in d)) d[k] = o[k] as number;
  return d;
}
const SOLID_FORMULA: Record<Solid, [string, string]> = {
  cube: ['V = a³', 'A = 6a²'],
  cuboid: ['V = l × w × h', 'A = 2(lw + lh + wh)'],
  cylinder: ['V = πr²h', 'A = 2πr(r + h)'],
  cone: ['V = ⅓πr²h', 'A = πr(r + s), s = √(r² + h²)'],
  sphere: ['V = ⁴⁄₃πr³', 'A = 4πr²'],
  hemisphere: ['V = ⅔πr³', 'A = 3πr² (curved + flat)'],
  pyramid: ['V = ⅓ × l × w × h', 'A = lw + l·s₁ + w·s₂ (slant heights)'],
  prism: ['V = base area × l', 'A = 2 × base + perimeter × l'],
  capsule: ['V = πr²(⁴⁄₃r + h)', 'A = 2πr(2r + h)'],
  frustum: ['V = ⅓πh(R² + Rr + r²)', 'A = π(R + r)s + π(R² + r²)'],
};
const AREA_FORMULA: Record<Shape2D, string> = {
  rectangle: 'A = length × width',
  square: 'A = a²',
  triangle: 'A = ½ × base × height',
  circle: 'A = πr²',
  ellipse: 'A = π × a × b',
  trapezoid: 'A = ½(a + b) × h',
  parallelogram: 'A = base × height',
  rhombus: 'A = ½ × d₁ × d₂',
  sector: 'A = πr² × θ ÷ 360',
  polygon: 'A = n × a² ÷ (4 tan(π ÷ n))',
};

function solidProcessor(headline: 'volume' | 'surface') {
  return defineProcessor(z.object({ shape: z.enum(Object.keys(SOLID_FORMULA) as [Solid, ...Solid[]]).optional().default('cylinder'), ...dims }), (o) => {
    const d = readDims(o.shape, o);
    const s = solid(o.shape, d);
    const u = o.unit;
    const [vf, af] = SOLID_FORMULA[o.shape];
    const vol = `${f(s.volume)} ${u}³`;
    const surf = `${f(s.surface)} ${u}²`;
    return {
      result: headline === 'volume' ? `Volume ${vol}` : `Surface area ${surf}`,
      stats: headline === 'volume' ? { Volume: vol, 'Surface area': surf, ...(u === 'cm' ? { 'In litres': `${f(s.volume / 1000)} L` } : u === 'm' ? { 'In litres': `${f(s.volume * 1000)} L` } : {}), ...('slant' in s && s.slant ? { 'Slant height': `${f(s.slant)} ${u}` } : {}) } : { 'Surface area': surf, Volume: vol, ...('slant' in s && s.slant ? { 'Slant height': `${f(s.slant)} ${u}` } : {}) },
      steps: headline === 'volume' ? [vf, `= ${vol}`] : [af, `= ${surf}`],
    };
  });
}

function baseCalculator(base: 2 | 16) {
  const name = base === 2 ? 'binary' : 'hexadecimal';
  return defineProcessor(z.object({ a: text(`a ${name} number`), op: z.enum(['+', '-', '*', '/', '%', 'and', 'or', 'xor', 'not', 'shl', 'shr']).optional().default('+'), b: z.string().optional().default(''), bits: z.enum(['8', '16', '32', '64']).optional().default('8') }), (o) => {
    const a = parseInBase(o.a, base);
    if (a === null) throw new ToolError(`"${o.a}" is not a ${name} number${base === 2 ? ' (use only 0 and 1)' : ' (use 0-9 and A-F)'}`, 'INVALID_INPUT');
    const unary = o.op === 'not';
    const isShift = o.op === 'shl' || o.op === 'shr';
    const b = unary ? 0n : isShift ? BigInt(Math.max(0, Math.floor(Number(o.b) || 0))) : parseInBase(o.b, base);
    if (b === null) throw new ToolError(`Enter the second ${name} number`, 'MISSING_INPUT');
    let r;
    try {
      r = baseOp(a, o.op as BaseOp, b, Number(o.bits));
    } catch {
      throw new ToolError('You cannot divide by zero', 'DIVIDE_BY_ZERO');
    }
    const sym: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '%': 'mod', and: 'AND', or: 'OR', xor: 'XOR', not: 'NOT', shl: '<<', shr: '>>' };
    const show = (v: bigint) => toBase(v, base);
    return {
      result: `${unary ? `NOT ${show(a)}` : `${show(a)} ${sym[o.op]} ${isShift ? b.toString() : show(b)}`} = ${show(r.value)}`,
      stats: { [base === 2 ? 'Binary result' : 'Hex result']: show(r.value), Decimal: r.value.toString(), [base === 2 ? 'Hexadecimal' : 'Binary']: toBase(r.value, base === 2 ? 16 : 2), Octal: toBase(r.value, 8), ...(r.remainder !== undefined ? { Remainder: `${show(r.remainder)} (${r.remainder})` } : {}) },
      steps: [`In decimal: ${a}${unary ? '' : ` ${sym[o.op]} ${b}`} = ${r.value}${unary ? ` (within ${o.bits} bits)` : ''}`, `Converted back to ${name}: ${show(r.value)}`],
      table: table(['', base === 2 ? 'Binary' : 'Hex', 'Decimal'], [['A', show(a), a.toString()], ...(unary ? [] : [['B', isShift ? '-' : show(b), b.toString()]]), ['Result', show(r.value), r.value.toString()]]),
    };
  });
}

export const processors: ProcessorMap = {
  // ---------- Arithmetic ----------
  'basic-calculator': defineProcessor(z.object({ expression: text('a calculation') }), (o) => {
    let v: number;
    try {
      v = evaluate(o.expression);
    } catch (e) {
      throw new ToolError(`Cannot work that out: ${(e as Error).message}`, 'INVALID_INPUT');
    }
    if (!Number.isFinite(v)) throw new ToolError('The answer is not a finite number (dividing by zero?)', 'INVALID_INPUT');
    return {
      result: `${o.expression} = ${f(v, 12)}`,
      stats: { Answer: f(v, 12), Rounded: f(Number(v.toFixed(2)), 12), 'Scientific notation': `${scientific(v, 10).mantissa} × 10^${scientific(v).exponent}` },
      steps: ['Brackets first, then powers, then × and ÷ from left to right, then + and − (BODMAS)', `${o.expression.replace(/\*/g, '×').replace(/\//g, '÷')} = ${f(v, 12)}`],
    };
  }),

  'long-division-calculator': defineProcessor(z.object({ dividend: text('the dividend'), divisor: text('the divisor'), decimals: opt(0, 100) }), (o) => {
    if (!/^-?\d+$/.test(o.dividend.replace(/,/g, '')) || !/^-?\d+$/.test(o.divisor.replace(/,/g, ''))) throw new ToolError('Enter whole numbers for long division', 'INVALID_INPUT');
    const dv = BigInt(o.divisor.replace(/,/g, ''));
    if (dv === 0n) throw new ToolError('You cannot divide by zero', 'DIVIDE_BY_ZERO');
    const r = longDivision(BigInt(o.dividend.replace(/,/g, '')), dv, Math.round(o.decimals ?? 20));
    return {
      result: `${o.dividend} ÷ ${o.divisor} = ${r.whole} remainder ${r.remainder}`,
      stats: { 'Quotient and remainder': `${r.whole} R ${r.remainder}`, Decimal: r.decimal, ...(r.repeating ? { 'Repeating decimal': r.repeating } : {}), 'As a mixed number': r.remainder ? `${r.whole} ${r.remainder}/${dv < 0n ? -dv : dv}` : r.whole.toString() },
      steps: r.steps.map((s, i) => `Bring down to ${s.bring}: ${s.bring} ÷ ${dv < 0n ? -dv : dv} = ${s.q}, ${s.q} × ${dv < 0n ? -dv : dv} = ${s.product}, ${s.bring} − ${s.product} = ${s.rem}${i === r.steps.length - 1 ? ' (remainder)' : ''}`),
      table: table(['Step', 'Working number', 'Quotient digit', 'Subtract', 'Remainder'], r.steps.map((s, i) => [i + 1, s.bring.toString(), s.q.toString(), s.product.toString(), s.rem.toString()])),
    };
  }),

  'big-number-calculator': defineProcessor(z.object({ a: text('the first number'), op: z.enum(['+', '-', '*', '/', '^', 'mod']).optional().default('*'), b: text('the second number'), precision: opt(0, 1000) }), (o) => {
    const a = parseDec(o.a);
    const b = parseDec(o.b);
    if (!a) throw new ToolError(`"${o.a.slice(0, 30)}" is not a number`, 'INVALID_INPUT');
    if (!b) throw new ToolError(`"${o.b.slice(0, 30)}" is not a number`, 'INVALID_INPUT');
    let r;
    try {
      r = decOp(a, o.op, b, Math.round(o.precision ?? 50));
    } catch (e) {
      throw new ToolError((e as Error).message, 'INVALID_INPUT');
    }
    const s = decToString(r);
    if (s.length > 20000) throw new ToolError('The answer has more than 20,000 digits - try smaller numbers', 'TOO_BIG');
    const digits = s.replace(/^-/, '').split('.')[0].replace(/^0$/, '').length;
    const sym: Record<string, string> = { '+': '+', '-': '−', '*': '×', '/': '÷', '^': '^', mod: 'mod' };
    return {
      result: `${o.a} ${sym[o.op]} ${o.b} = ${s.length > 120 ? `${s.slice(0, 120)}…` : s}`,
      stats: { Answer: s, 'Digits before the decimal point': String(digits), ...(digits > 15 ? { Approximately: `${s[0] === '-' ? '-' : ''}${s.replace(/^-/, '')[0]}.${s.replace(/^-/, '').slice(1, 7)} × 10^${digits - 1}` } : {}) },
      steps: ['Calculated exactly with whole-number arithmetic - no rounding errors', ...(o.op === '/' ? [`Division is shown to ${Math.round(o.precision ?? 50)} decimal places`] : [])],
    };
  }),

  'binary-calculator': baseCalculator(2),
  'hex-calculator': baseCalculator(16),

  // ---------- Geometry ----------
  'area-calculator': defineProcessor(z.object({ shape: z.enum(Object.keys(AREA_FORMULA) as [Shape2D, ...Shape2D[]]).optional().default('rectangle'), ...dims }), (o) => {
    const d = readDims(o.shape, o);
    const r = area2d(o.shape, d);
    const u = o.unit;
    return {
      result: `Area ${f(r.area)} ${u}²`,
      stats: { Area: `${f(r.area)} ${u}²`, ...(r.perimeter !== undefined ? { Perimeter: `${f(r.perimeter)} ${u}` } : {}), ...(u === 'm' ? { 'In square feet': `${f(r.area * 10.7639)} ft²` } : u === 'ft' ? { 'In square metres': `${f(r.area / 10.7639)} m²` } : {}) },
      steps: [AREA_FORMULA[o.shape], `= ${f(r.area)} ${u}²`],
    };
  }),
  'volume-calculator': solidProcessor('volume'),
  'surface-area-calculator': solidProcessor('surface'),

  'slope-calculator': defineProcessor(z.object({ x1: n(-1e12, 1e12, 'x₁'), y1: n(-1e12, 1e12, 'y₁'), x2: n(-1e12, 1e12, 'x₂'), y2: n(-1e12, 1e12, 'y₂') }), (o) => {
    if (o.x1 === o.x2 && o.y1 === o.y2) throw new ToolError('Enter two different points', 'INVALID_INPUT');
    const s = slopeOf(o.x1, o.y1, o.x2, o.y2);
    const vertical = !Number.isFinite(s.m);
    const eq = vertical ? `x = ${f(o.x1)}` : lineEquation(s.m, s.intercept);
    const xs = [Math.min(o.x1, o.x2) - Math.abs(s.dx) * 0.25 - 1, Math.max(o.x1, o.x2) + Math.abs(s.dx) * 0.25 + 1];
    const pts = Array.from({ length: 9 }, (_, i) => xs[0] + ((xs[1] - xs[0]) * i) / 8);
    return {
      result: vertical ? 'Vertical line - the slope is undefined' : `Slope m = ${f(s.m)}`,
      stats: { 'Slope (m)': vertical ? 'Undefined (vertical)' : f(s.m), 'Equation of the line': eq, 'Angle with the x-axis': `${f(s.angle, 6)}°`, 'Grade (rise ÷ run)': vertical ? '∞' : `${f(s.grade, 6)}%`, 'Distance between the points': f(s.distance), 'y-intercept': vertical ? '-' : f(s.intercept) },
      steps: [`m = (y₂ − y₁) ÷ (x₂ − x₁) = (${f(o.y2)} − ${f(o.y1)}) ÷ (${f(o.x2)} − ${f(o.x1)}) = ${vertical ? 'undefined' : f(s.m)}`, ...(vertical ? [] : [`b = y₁ − m·x₁ = ${f(o.y1)} − ${f(s.m)} × ${f(o.x1)} = ${f(s.intercept)}`]), `Distance = √(Δx² + Δy²) = ${f(s.distance)}`],
      ...(vertical ? {} : { chart: { type: 'line', labels: pts.map((x) => f(x, 3)), series: [{ name: 'y', values: pts.map((x) => s.m * x + s.intercept) }], format: 'number', xTitle: 'x' } }),
    };
  }),

  'distance-calculator': defineProcessor(z.object({ mode: z.enum(['2d', '3d', 'map']).optional().default('2d'), x1: opt(), y1: opt(), z1: opt(), x2: opt(), y2: opt(), z2: opt(), lat1: opt(-90, 90), lon1: opt(-180, 180), lat2: opt(-90, 90), lon2: opt(-180, 180) }), (o) => {
    if (o.mode === 'map') {
      if ([o.lat1, o.lon1, o.lat2, o.lon2].some((v) => v === undefined)) throw new ToolError('Enter both latitudes and longitudes', 'MISSING_INPUT');
      const h = haversine(o.lat1!, o.lon1!, o.lat2!, o.lon2!);
      const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
      return {
        result: `${f(h.km, 6)} km (${f(h.miles, 6)} miles)`,
        stats: { 'Distance (great circle)': `${f(h.km, 6)} km`, Miles: f(h.miles, 6), 'Nautical miles': f(h.nauticalMiles, 6), 'Initial bearing': `${f(h.bearing, 5)}° (${dirs[Math.round(h.bearing / 45) % 8]})` },
        steps: ['Haversine formula: a = sin²(Δφ/2) + cos φ₁ cos φ₂ sin²(Δλ/2); d = 2R·asin(√a)', `Earth's mean radius R = 6,371 km`],
        note: 'This is the straight "as the crow flies" distance over the Earth\'s surface; road distances are usually 20-40% longer.',
      };
    }
    const three = o.mode === '3d';
    const need = three ? [o.x1, o.y1, o.z1, o.x2, o.y2, o.z2] : [o.x1, o.y1, o.x2, o.y2];
    if (need.some((v) => v === undefined)) throw new ToolError('Enter the coordinates of both points', 'MISSING_INPUT');
    const dx = o.x2! - o.x1!;
    const dy = o.y2! - o.y1!;
    const dz = three ? o.z2! - o.z1! : 0;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    return {
      result: `Distance ${f(d)}`,
      stats: { Distance: f(d), 'Midpoint': three ? `(${f((o.x1! + o.x2!) / 2)}, ${f((o.y1! + o.y2!) / 2)}, ${f((o.z1! + o.z2!) / 2)})` : `(${f((o.x1! + o.x2!) / 2)}, ${f((o.y1! + o.y2!) / 2)})`, 'Δx': f(dx), 'Δy': f(dy), ...(three ? { 'Δz': f(dz) } : {}) },
      steps: [`d = √(Δx² + Δy²${three ? ' + Δz²' : ''}) = √(${f(dx * dx)} + ${f(dy * dy)}${three ? ` + ${f(dz * dz)}` : ''}) = ${f(d)}`],
    };
  }),

  // ---------- Sequences and errors ----------
  'number-sequence-calculator': defineProcessor(z.object({ mode: z.enum(['detect', 'arithmetic', 'geometric', 'fibonacci']).optional().default('detect'), terms: z.string().optional().default(''), first: opt(), step: opt(), n: n(1, 10000, 'n') }), (o) => {
    const k = Math.round(o.n);
    let next: (i: number) => number;
    let rule: string;
    let kind: string;
    if (o.mode === 'fibonacci') {
      const fk = fibonacci(k);
      const list = Array.from({ length: Math.min(k, 20) }, (_, i) => fibonacci(i + 1).toString());
      return {
        result: `F(${k}) = ${fk.toString().length > 60 ? `${fk.toString().slice(0, 60)}…` : fk}`,
        stats: { [`Fibonacci number F(${k})`]: fk.toString(), Digits: String(fk.toString().length), 'Ratio to the previous (→ golden ratio)': f(Number(fk) / Number(fibonacci(k - 1)) || 0, 12) },
        steps: ['F(1) = F(2) = 1; each term is the sum of the two before it'],
        table: table(['n', 'F(n)'], list.map((v, i) => [i + 1, v])),
      };
    }
    if (o.mode === 'detect') {
      const xs = numberList(o.terms, 'at least three terms');
      const d = detectSequence(xs);
      if (!d) throw new ToolError('This is not an arithmetic, geometric, quadratic or Fibonacci-type sequence', 'NO_PATTERN');
      ({ next, rule, kind } = d);
    } else {
      if (o.first === undefined || o.step === undefined) throw new ToolError(`Enter the first term and the common ${o.mode === 'arithmetic' ? 'difference' : 'ratio'}`, 'MISSING_INPUT');
      const a = o.first;
      const s = o.step;
      kind = o.mode;
      next = o.mode === 'arithmetic' ? (i) => a + (i - 1) * s : (i) => a * s ** (i - 1);
      rule = o.mode === 'arithmetic' ? `aₙ = ${f(a)} + (n − 1) × ${f(s)}` : `aₙ = ${f(a)} × ${f(s)}^(n − 1)`;
    }
    let sum = 0;
    for (let i = 1; i <= Math.min(k, 10000); i++) sum += next(i);
    return {
      result: `Term ${k} = ${f(next(k), 12)}`,
      stats: { [`Term ${k}`]: f(next(k), 12), [`Sum of the first ${k} terms`]: f(sum, 12), 'Sequence type': kind[0].toUpperCase() + kind.slice(1), Rule: rule },
      steps: [rule, `a${k} = ${f(next(k), 12)}`],
      table: table(['n', 'Term'], Array.from({ length: Math.min(k, 15) }, (_, i) => [i + 1, f(next(i + 1), 12)])),
    };
  }),

  'percent-error-calculator': defineProcessor(z.object({ observed: n(-1e300, 1e300, 'the measured value'), actual: n(-1e300, 1e300, 'the true value') }), (o) => {
    if (o.actual === 0) throw new ToolError('Percent error is undefined when the true value is 0', 'INVALID_INPUT');
    const err = o.observed - o.actual;
    const pe = (Math.abs(err) / Math.abs(o.actual)) * 100;
    const diff = (Math.abs(o.observed - o.actual) / ((Math.abs(o.observed) + Math.abs(o.actual)) / 2)) * 100;
    return {
      result: `Percent error ${pct(pe)}`,
      stats: { 'Percent error': pct(pe), 'Absolute error': f(Math.abs(err)), 'Signed error': `${err >= 0 ? '+' : '−'}${f(Math.abs(err))} (${err >= 0 ? 'over' : 'under'})`, 'Relative error': f(err / o.actual, 8), 'Percent difference': pct(diff) },
      steps: [`Percent error = |measured − true| ÷ |true| × 100`, `= |${f(o.observed)} − ${f(o.actual)}| ÷ ${f(Math.abs(o.actual))} × 100 = ${pct(pe)}`],
      note: 'Percent difference compares two measurements when neither is the "true" value, using their average.',
    };
  }),

  // ---------- Statistics ----------
  'standard-deviation-calculator': defineProcessor(z.object({ data: text('the data'), type: z.enum(['sample', 'population']).optional().default('sample') }), (o) => {
    const xs = numberList(o.data, 'some numbers');
    if (xs.length < 2) throw new ToolError('Enter at least two numbers', 'MISSING_INPUT');
    const d = describe(xs);
    const sample = o.type === 'sample';
    const sd = sample ? d.sampleSd : d.popSd;
    const varc = sample ? d.sampleVar : d.popVar;
    return {
      result: `${sample ? 'Sample' : 'Population'} standard deviation ${f(sd, 8)}`,
      stats: { [`Standard deviation (${sample ? 's' : 'σ'})`]: f(sd, 8), Variance: f(varc, 8), Mean: f(d.mean, 10), Count: String(d.n), Sum: f(d.sum, 12), 'Sum of squared deviations': f(d.ss, 10), [sample ? 'Population SD (σ)' : 'Sample SD (s)']: f(sample ? d.popSd : d.sampleSd, 8), 'Standard error of the mean': f(d.se, 8), 'Coefficient of variation': pct(d.cv, 2) },
      steps: [`Mean = ${f(d.sum)} ÷ ${d.n} = ${f(d.mean, 10)}`, `Sum of squared deviations Σ(x − mean)² = ${f(d.ss, 10)}`, `Variance = ${f(d.ss, 10)} ÷ ${sample ? `(${d.n} − 1)` : d.n} = ${f(varc, 10)}`, `Standard deviation = √variance = ${f(sd, 10)}`],
      table: table(['x', 'x − mean', '(x − mean)²'], xs.slice(0, 200).map((x) => [f(x), f(x - d.mean, 8), f((x - d.mean) ** 2, 8)])),
      note: 'Use the sample SD (divide by n − 1) when your data is a sample from a larger group - the usual case. Use the population SD only when you have every member of the group.',
    };
  }),

  'probability-calculator': defineProcessor(z.object({ mode: z.enum(['two', 'binomial', 'repeat']).optional().default('two'), pa: opt(0, 1), pb: opt(0, 1), p: opt(0, 1), trials: opt(1, 100000), k: opt(0, 100000) }), (o) => {
    if (o.mode === 'two') {
      if (o.pa === undefined || o.pb === undefined) throw new ToolError('Enter P(A) and P(B) between 0 and 1', 'MISSING_INPUT');
      const a = o.pa;
      const b = o.pb;
      const rows: [string, number][] = [['P(A and B)', a * b], ['P(A or B)', a + b - a * b], ['P(not A)', 1 - a], ['P(not B)', 1 - b], ['P(exactly one)', a + b - 2 * a * b], ['P(neither)', (1 - a) * (1 - b)]];
      return {
        result: `P(A and B) = ${prob(a * b)}, P(A or B) = ${prob(a + b - a * b)}`,
        stats: Object.fromEntries(rows.map(([k, v]) => [k, `${prob(v)} (${pct(v * 100, 4)})`])),
        steps: ['For independent events: P(A and B) = P(A) × P(B)', 'P(A or B) = P(A) + P(B) − P(A and B)'],
        note: 'These assume A and B are independent - one does not affect the other.',
      };
    }
    if (o.p === undefined || !o.trials) throw new ToolError('Enter the probability of success and the number of trials', 'MISSING_INPUT');
    const nT = Math.round(o.trials);
    if (o.mode === 'repeat') {
      const atLeast = 1 - (1 - o.p) ** nT;
      return {
        result: `P(at least once in ${nT}) = ${prob(atLeast)}`,
        stats: { 'At least once': `${prob(atLeast)} (${pct(atLeast * 100, 4)})`, Never: prob((1 - o.p) ** nT), 'Every time': prob(o.p ** nT), 'Expected number of successes': f(nT * o.p) },
        steps: [`P(at least once) = 1 − P(never) = 1 − (1 − ${o.p})^${nT} = ${prob(atLeast)}`],
      };
    }
    const k = Math.round(o.k ?? 0);
    if (k > nT) throw new ToolError('k cannot be more than the number of trials', 'INVALID_INPUT');
    let cdf = 0;
    for (let i = 0; i <= k; i++) cdf += binomialPmf(i, nT, o.p);
    const exact = binomialPmf(k, nT, o.p);
    const show = Array.from({ length: Math.min(nT + 1, 41) }, (_, i) => i);
    return {
      result: `P(exactly ${k}) = ${prob(exact)}`,
      stats: { [`Exactly ${k}`]: prob(exact), [`At most ${k}`]: prob(Math.min(1, cdf)), [`At least ${k}`]: prob(Math.min(1, 1 - cdf + exact)), [`More than ${k}`]: prob(Math.max(0, 1 - cdf)), Mean: f(nT * o.p), 'Standard deviation': f(Math.sqrt(nT * o.p * (1 - o.p))) },
      steps: [`P(X = k) = C(n, k) × p^k × (1 − p)^(n − k) = C(${nT}, ${k}) × ${o.p}^${k} × ${f(1 - o.p)}^${nT - k} = ${prob(exact)}`],
      chart: { type: 'bar', labels: show.map(String), series: [{ name: 'P(X = k)', values: show.map((i) => binomialPmf(i, nT, o.p!)) }], format: 'number', xTitle: 'Successes (k)' },
    };
  }),

  'z-score-calculator': defineProcessor(z.object({ mode: z.enum(['score', 'between', 'from-p']).optional().default('score'), x: opt(), x2: opt(), mean: n(-1e300, 1e300, 'the mean'), sd: n(1e-300, 1e300, 'the standard deviation'), p: opt(0, 1) }), (o) => {
    const z = (x: number) => (x - o.mean) / o.sd;
    if (o.mode === 'from-p') {
      if (o.p === undefined || o.p <= 0 || o.p >= 1) throw new ToolError('Enter a probability between 0 and 1', 'MISSING_INPUT');
      const zz = normalInv(o.p);
      return {
        result: `z = ${f(zz, 6)}, x = ${f(o.mean + zz * o.sd, 8)}`,
        stats: { 'z-score': f(zz, 8), 'Value (x)': f(o.mean + zz * o.sd, 10), Percentile: pct(o.p * 100, 4) },
        steps: [`Find z where P(Z < z) = ${o.p}: z = ${f(zz, 8)}`, `x = mean + z × SD = ${f(o.mean)} + ${f(zz, 6)} × ${f(o.sd)} = ${f(o.mean + zz * o.sd, 8)}`],
      };
    }
    if (o.x === undefined) throw new ToolError('Enter the value x', 'MISSING_INPUT');
    const z1 = z(o.x);
    if (o.mode === 'between') {
      if (o.x2 === undefined) throw new ToolError('Enter the second value', 'MISSING_INPUT');
      const z2 = z(o.x2);
      const pb = Math.abs(normalCdf(z2) - normalCdf(z1));
      return {
        result: `P(${f(Math.min(o.x, o.x2))} < X < ${f(Math.max(o.x, o.x2))}) = ${prob(pb)}`,
        stats: { 'Probability between': `${prob(pb)} (${pct(pb * 100, 4)})`, 'z₁': f(z1, 6), 'z₂': f(z2, 6), Outside: prob(1 - pb) },
        steps: [`z₁ = ${f(z1, 6)}, z₂ = ${f(z2, 6)}`, `P = |Φ(z₂) − Φ(z₁)| = ${prob(pb)}`],
      };
    }
    const below = normalCdf(z1);
    return {
      result: `z = ${f(z1, 6)}`,
      stats: { 'z-score': f(z1, 8), 'P(X < x) - percentile': `${prob(below)} (${pct(below * 100, 4)})`, 'P(X > x)': prob(1 - below), 'P(mean ± |z|·SD)': prob(1 - 2 * Math.min(below, 1 - below)) },
      steps: [`z = (x − mean) ÷ SD = (${f(o.x)} − ${f(o.mean)}) ÷ ${f(o.sd)} = ${f(z1, 8)}`, `P(X < x) = Φ(${f(z1, 6)}) = ${prob(below)}`],
      chart: { type: 'scale', value: Math.max(-4, Math.min(4, z1)), min: -4, max: 4, valueLabel: `z = ${f(z1, 3)}`, bands: [{ label: 'Unusually low', from: -4, to: -2, tone: 'warn' }, { label: 'Typical', from: -2, to: 2, tone: 'good' }, { label: 'Unusually high', from: 2, to: 4, tone: 'warn' }] },
    };
  }),

  'confidence-interval-calculator': defineProcessor(z.object({ mode: z.enum(['mean', 'proportion']).optional().default('mean'), mean: opt(), sd: opt(0), n: n(2, 1e9, 'the sample size'), successes: opt(0), confidence: n(50, 99.99, 'the confidence level'), dist: z.enum(['auto', 'z', 't']).optional().default('auto') }), (o) => {
    const alpha = 1 - o.confidence / 100;
    const nn = Math.round(o.n);
    if (o.mode === 'proportion') {
      if (o.successes === undefined || o.successes > nn) throw new ToolError('Enter the number of successes (no more than the sample size)', 'MISSING_INPUT');
      const p = o.successes / nn;
      const z = normalInv(1 - alpha / 2);
      const me = z * Math.sqrt((p * (1 - p)) / nn);
      // Wilson score interval - better behaved for small samples and proportions near 0 or 1
      const den = 1 + (z * z) / nn;
      const centre = (p + (z * z) / (2 * nn)) / den;
      const half = (z * Math.sqrt((p * (1 - p)) / nn + (z * z) / (4 * nn * nn))) / den;
      return {
        result: `${pct(p * 100, 2)} ± ${pct(me * 100, 2)}`,
        stats: { 'Confidence interval': `${pct((p - me) * 100, 3)} to ${pct((p + me) * 100, 3)}`, 'Sample proportion': pct(p * 100, 3), 'Margin of error': `± ${pct(me * 100, 3)}`, 'Wilson interval': `${pct((centre - half) * 100, 3)} to ${pct((centre + half) * 100, 3)}`, 'z critical value': f(z, 6) },
        steps: [`p̂ = ${o.successes} ÷ ${nn} = ${f(p, 6)}`, `Margin = z × √(p̂(1 − p̂) ÷ n) = ${f(z, 4)} × √(${f(p, 4)} × ${f(1 - p, 4)} ÷ ${nn}) = ${f(me, 6)}`],
      };
    }
    if (o.mean === undefined || o.sd === undefined) throw new ToolError('Enter the sample mean and standard deviation', 'MISSING_INPUT');
    const useT = o.dist === 't' || (o.dist === 'auto' && nn < 30);
    const crit = useT ? tInv(1 - alpha / 2, nn - 1) : normalInv(1 - alpha / 2);
    const se = o.sd / Math.sqrt(nn);
    const me = crit * se;
    return {
      result: `${f(o.mean)} ± ${f(me, 6)}`,
      stats: { 'Confidence interval': `${f(o.mean - me, 8)} to ${f(o.mean + me, 8)}`, 'Margin of error': `± ${f(me, 8)}`, 'Standard error': f(se, 8), [`${useT ? `t (df = ${nn - 1})` : 'z'} critical value`]: f(crit, 6), Distribution: useT ? 'Student\'s t (small sample)' : 'Normal (z)' },
      steps: [`Standard error = s ÷ √n = ${f(o.sd)} ÷ √${nn} = ${f(se, 8)}`, `${useT ? 't' : 'z'} for ${o.confidence}% confidence = ${f(crit, 6)}`, `Margin = ${f(crit, 6)} × ${f(se, 6)} = ${f(me, 8)}`],
      note: `We are ${o.confidence}% confident the true mean lies in this range - if we repeated the sampling many times, about ${o.confidence}% of such intervals would contain it.`,
    };
  }),

  'p-value-calculator': defineProcessor(z.object({ test: z.enum(['z', 't', 'chi', 'f']).optional().default('z'), stat: n(-1e6, 1e6, 'the test statistic'), df: opt(1, 1e7), df2: opt(1, 1e7), tails: z.enum(['two', 'left', 'right']).optional().default('two'), alpha: opt(0.0001, 0.5) }), (o) => {
    let cdf: number;
    let name: string;
    if (o.test === 'z') {
      cdf = normalCdf(o.stat);
      name = 'z';
    } else if (o.test === 't') {
      if (!o.df) throw new ToolError('Enter the degrees of freedom', 'MISSING_INPUT');
      cdf = tCdf(o.stat, o.df);
      name = `t (df = ${o.df})`;
    } else if (o.test === 'chi') {
      if (!o.df) throw new ToolError('Enter the degrees of freedom', 'MISSING_INPUT');
      if (o.stat < 0) throw new ToolError('Chi-square statistics cannot be negative', 'INVALID_INPUT');
      cdf = chiSquareCdf(o.stat, o.df);
      name = `χ² (df = ${o.df})`;
    } else {
      if (!o.df || !o.df2) throw new ToolError('Enter both degrees of freedom', 'MISSING_INPUT');
      if (o.stat < 0) throw new ToolError('F statistics cannot be negative', 'INVALID_INPUT');
      cdf = fCdf(o.stat, o.df, o.df2);
      name = `F (${o.df}, ${o.df2})`;
    }
    const tails = (o.test === 'chi' || o.test === 'f') && o.tails === 'two' ? 'right' : (o.tails as Tails);
    const p = pValue(cdf, tails);
    const alpha = o.alpha ?? 0.05;
    return {
      result: `p = ${prob(p)}`,
      stats: { 'p-value': prob(p), [`Significant at α = ${alpha}?`]: p < alpha ? 'Yes - reject the null hypothesis' : 'No - do not reject the null hypothesis', Test: `${name}, ${tails === 'two' ? 'two-tailed' : tails === 'left' ? 'left-tailed' : 'right-tailed'}`, 'Cumulative probability': prob(cdf) },
      steps: [tails === 'two' ? `p = 2 × min(P(X ≤ ${o.stat}), P(X ≥ ${o.stat}))` : tails === 'left' ? `p = P(X ≤ ${o.stat})` : `p = P(X ≥ ${o.stat})`, `= ${prob(p)}`, ...(tails !== o.tails ? ['Chi-square and F tests are right-tailed'] : [])],
      note: 'A p-value is the chance of a result at least this extreme if the null hypothesis were true. It is not the chance the hypothesis is true.',
    };
  }),

  'sample-size-calculator': defineProcessor(z.object({ mode: z.enum(['size', 'margin']).optional().default('size'), confidence: n(50, 99.99, 'the confidence level'), margin: opt(0.01, 50), proportion: opt(0, 100), population: opt(1, 1e12), n: opt(1, 1e12) }), (o) => {
    const p = o.proportion ?? 50;
    if (o.mode === 'margin') {
      if (!o.n) throw new ToolError('Enter the sample size', 'MISSING_INPUT');
      const r = marginOfError({ confidence: o.confidence, n: Math.round(o.n), proportionPct: p, population: o.population });
      return {
        result: `Margin of error ± ${pct(r.margin, 2)}`,
        stats: { 'Margin of error': `± ${pct(r.margin, 3)}`, 'z value': f(r.z, 6), 'Sample size': f(Math.round(o.n)) },
        steps: [`Margin = z × √(p(1 − p) ÷ n)${o.population ? ' × √((N − n) ÷ (N − 1))' : ''} = ${pct(r.margin, 4)}`],
      };
    }
    if (!o.margin) throw new ToolError('Enter the margin of error you can accept', 'MISSING_INPUT');
    const r = sampleSize({ confidence: o.confidence, marginPct: o.margin, proportionPct: p, population: o.population });
    return {
      result: `You need ${f(r.n)} responses`,
      stats: { 'Sample size needed': f(r.n), ...(o.population ? { 'Without population correction': f(Math.ceil(r.n0 - 1e-9)) } : {}), 'z value': f(r.z, 6) },
      steps: [`n₀ = z² × p(1 − p) ÷ e² = ${f(r.z, 4)}² × ${p / 100} × ${1 - p / 100} ÷ ${(o.margin / 100) ** 2} = ${f(r.n0, 6)}`, ...(o.population ? [`For a population of ${f(o.population)}: n = n₀ ÷ (1 + (n₀ − 1) ÷ N) = ${f(r.n)}`] : [])],
      table: table(['Margin of error', 'Sample size'], [1, 2, 3, 4, 5, 7, 10].map((e) => [`± ${e}%`, f(sampleSize({ confidence: o.confidence, marginPct: e, proportionPct: p, population: o.population }).n)])),
      note: 'Use 50% for the expected proportion if you do not know it - it gives the largest (safest) sample size.',
    };
  }),

  // ---------- Matrices and decay ----------
  'matrix-calculator': defineProcessor(z.object({ op: z.enum(['det', 'inverse', 'transpose', 'rank', 'add', 'subtract', 'multiply', 'power']).optional().default('det'), a: text('matrix A'), b: z.string().optional().default(''), power: opt(0, 100) }), (o) => {
    const A = parseMatrix(o.a);
    if (!A) throw new ToolError('Matrix A: write one row per line, numbers separated by spaces, with every row the same length', 'INVALID_INPUT');
    if (A.length > 12 || A[0].length > 12) throw new ToolError('Use matrices up to 12 × 12', 'TOO_BIG');
    const sq = A.length === A[0].length;
    const size = (m: Matrix) => `${m.length} × ${m[0].length}`;
    const show = (m: Matrix, title: string) => ({ table: table([title, ...m[0].map((_, j) => `Col ${j + 1}`)], m.map((r, i) => [`Row ${i + 1}`, ...r.map((v) => f(v, 10))])) });
    if (o.op === 'det' || o.op === 'rank') {
      if (o.op === 'det' && !sq) throw new ToolError('The determinant needs a square matrix', 'NOT_SQUARE');
      const e = eliminate(A);
      return o.op === 'det'
        ? { result: `det(A) = ${f(e.det, 12)}`, stats: { Determinant: f(e.det, 12), Rank: String(e.rank), Invertible: e.det !== 0 ? 'Yes' : 'No (singular)', Size: size(A) }, steps: ['Reduce A to upper-triangular form by row operations (partial pivoting)', 'The determinant is the product of the pivots, with a sign change for each row swap'] }
        : { result: `rank(A) = ${e.rank}`, stats: { Rank: String(e.rank), Size: size(A), 'Full rank': e.rank === Math.min(A.length, A[0].length) ? 'Yes' : 'No' }, steps: ['Row-reduce A; the rank is the number of non-zero rows (pivots)'] };
    }
    if (o.op === 'inverse') {
      if (!sq) throw new ToolError('Only square matrices have an inverse', 'NOT_SQUARE');
      const e = eliminate(A);
      if (!e.inverse) throw new ToolError('This matrix is singular (determinant 0), so it has no inverse', 'SINGULAR');
      return { result: `A⁻¹ = ${matrixText(e.inverse)}`, stats: { 'Inverse (A⁻¹)': matrixText(e.inverse), Determinant: f(e.det, 12) }, steps: ['Gauss-Jordan elimination on [A | I] gives [I | A⁻¹]'], ...show(e.inverse, 'A⁻¹') };
    }
    if (o.op === 'transpose') {
      const t = transpose(A);
      return { result: `Aᵀ = ${matrixText(t)}`, stats: { 'Transpose (Aᵀ)': matrixText(t), Size: size(t) }, steps: ['Rows become columns'], ...show(t, 'Aᵀ') };
    }
    if (o.op === 'power') {
      if (!sq) throw new ToolError('Powers need a square matrix', 'NOT_SQUARE');
      const k = Math.round(o.power ?? 2);
      let r: Matrix = A.map((row, i) => row.map((_, j) => (i === j ? 1 : 0)));
      for (let i = 0; i < k; i++) r = matMul(r, A);
      return { result: `A^${k} = ${matrixText(r)}`, stats: { [`A^${k}`]: matrixText(r) }, steps: [`Multiply A by itself ${k} times`], ...show(r, `A^${k}`) };
    }
    const B = parseMatrix(o.b);
    if (!B) throw new ToolError('Matrix B: write one row per line, numbers separated by spaces', 'INVALID_INPUT');
    if (o.op === 'multiply') {
      if (A[0].length !== B.length) throw new ToolError(`A has ${A[0].length} columns but B has ${B.length} rows - they must match to multiply`, 'SIZE_MISMATCH');
      const r = matMul(A, B);
      return { result: `A × B = ${matrixText(r)}`, stats: { 'A × B': matrixText(r), Size: size(r) }, steps: ['Each entry = row of A · column of B'], ...show(r, 'A × B') };
    }
    if (A.length !== B.length || A[0].length !== B[0].length) throw new ToolError('A and B must be the same size to add or subtract', 'SIZE_MISMATCH');
    const r = A.map((row, i) => row.map((v, j) => (o.op === 'add' ? v + B[i][j] : v - B[i][j])));
    return { result: `A ${o.op === 'add' ? '+' : '−'} B = ${matrixText(r)}`, stats: { [`A ${o.op === 'add' ? '+' : '−'} B`]: matrixText(r) }, steps: ['Add or subtract matching entries'], ...show(r, o.op === 'add' ? 'A + B' : 'A − B') };
  }),

  'half-life-calculator': defineProcessor(z.object({ solve: z.enum(['remaining', 'halfLife', 'time', 'initial']).optional().default('remaining'), n0: opt(0), nt: opt(0), t: opt(0), half: opt(0) }), (o) => {
    const need: Record<string, ['n0' | 'nt' | 't' | 'half', string][]> = {
      remaining: [['n0', 'the starting amount'], ['t', 'the time'], ['half', 'the half-life']],
      initial: [['nt', 'the amount left'], ['t', 'the time'], ['half', 'the half-life']],
      time: [['n0', 'the starting amount'], ['nt', 'the amount left'], ['half', 'the half-life']],
      halfLife: [['n0', 'the starting amount'], ['nt', 'the amount left'], ['t', 'the time']],
    };
    for (const [k, label] of need[o.solve]) if (!o[k] && !(k === 't' && o[k] === 0)) throw new ToolError(`Enter ${label}`, 'MISSING_INPUT');
    if ((o.solve === 'time' || o.solve === 'halfLife') && o.nt! >= o.n0!) throw new ToolError('The amount left must be smaller than the starting amount', 'INVALID_INPUT');
    const r = halfLife({ solve: o.solve, n0: o.n0, nt: o.nt, t: o.t, half: o.half });
    const head: Record<string, [string, string]> = { remaining: ['Amount left', f(r.nt)], initial: ['Starting amount', f(r.n0)], time: ['Time taken', f(r.t)], halfLife: ['Half-life', f(r.half)] };
    const pts = Array.from({ length: 9 }, (_, i) => (i * Math.max(r.t, r.half * 4)) / 8);
    return {
      result: `${head[o.solve][0]}: ${head[o.solve][1]}`,
      stats: { [head[o.solve][0]]: head[o.solve][1], 'Fraction left': pct(r.fractionLeft * 100, 4), 'Half-lives passed': f(r.t / r.half, 6), 'Decay constant (λ)': f(r.lambda, 8), 'Mean lifetime (τ)': f(r.meanLife, 8) },
      steps: ['N(t) = N₀ × (½)^(t ÷ T½)', `λ = ln 2 ÷ T½ = ${f(r.lambda, 8)}`, `${head[o.solve][0]} = ${head[o.solve][1]}`],
      chart: { type: 'line', labels: pts.map((x) => f(x, 3)), series: [{ name: 'Amount', values: pts.map((x) => r.n0 * 0.5 ** (x / r.half)) }], format: 'number', xTitle: 'Time' },
      note: 'Use the same time unit for the time and the half-life (years, days, hours...). Carbon-14 has a half-life of about 5,730 years.',
    };
  }),
};
