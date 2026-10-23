/**
 * Geometry, number, big-number and matrix maths for the math calculators (Batch N3). Pure functions, unit-tested.
 */

// ---------- Geometry ----------

export type Shape2D = 'rectangle' | 'square' | 'triangle' | 'circle' | 'ellipse' | 'trapezoid' | 'parallelogram' | 'rhombus' | 'sector' | 'polygon';
/** Area and perimeter of plane shapes; dims holds the inputs each shape needs */
export function area2d(shape: Shape2D, d: Record<string, number>) {
  switch (shape) {
    case 'rectangle':
      return { area: d.a * d.b, perimeter: 2 * (d.a + d.b) };
    case 'square':
      return { area: d.a * d.a, perimeter: 4 * d.a };
    case 'triangle': {
      // Base and height for the area; the perimeter needs all three sides
      const area = (d.b * d.h) / 2;
      return { area, perimeter: d.a && d.c ? d.a + d.b + d.c : undefined };
    }
    case 'circle':
      return { area: Math.PI * d.r * d.r, perimeter: 2 * Math.PI * d.r };
    case 'ellipse': {
      // Ramanujan's approximation for the perimeter
      const h = (d.a - d.b) ** 2 / (d.a + d.b) ** 2;
      return { area: Math.PI * d.a * d.b, perimeter: Math.PI * (d.a + d.b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))) };
    }
    case 'trapezoid':
      return { area: ((d.a + d.b) / 2) * d.h, perimeter: undefined };
    case 'parallelogram':
      return { area: d.b * d.h, perimeter: d.a ? 2 * (d.a + d.b) : undefined };
    case 'rhombus':
      return { area: (d.a * d.b) / 2, perimeter: 4 * Math.sqrt((d.a / 2) ** 2 + (d.b / 2) ** 2) };
    case 'sector':
      return { area: (Math.PI * d.r * d.r * d.angle) / 360, perimeter: 2 * d.r + (2 * Math.PI * d.r * d.angle) / 360 };
    case 'polygon': {
      const n = d.n;
      return { area: (n * d.a * d.a) / (4 * Math.tan(Math.PI / n)), perimeter: n * d.a };
    }
  }
}

export type Solid = 'cube' | 'cuboid' | 'cylinder' | 'cone' | 'sphere' | 'hemisphere' | 'pyramid' | 'prism' | 'capsule' | 'frustum';
/** Volume and total surface area of common solids */
export function solid(shape: Solid, d: Record<string, number>) {
  const pi = Math.PI;
  switch (shape) {
    case 'cube':
      return { volume: d.a ** 3, surface: 6 * d.a ** 2 };
    case 'cuboid':
      return { volume: d.l * d.w * d.h, surface: 2 * (d.l * d.w + d.l * d.h + d.w * d.h) };
    case 'cylinder':
      return { volume: pi * d.r ** 2 * d.h, surface: 2 * pi * d.r * (d.r + d.h) };
    case 'cone': {
      const s = Math.hypot(d.r, d.h);
      return { volume: (pi * d.r ** 2 * d.h) / 3, surface: pi * d.r * (d.r + s), slant: s };
    }
    case 'sphere':
      return { volume: (4 / 3) * pi * d.r ** 3, surface: 4 * pi * d.r ** 2 };
    case 'hemisphere':
      return { volume: (2 / 3) * pi * d.r ** 3, surface: 3 * pi * d.r ** 2 };
    case 'pyramid': {
      // Rectangular base l × w, height h
      const sl = Math.hypot(d.h, d.w / 2);
      const sw = Math.hypot(d.h, d.l / 2);
      return { volume: (d.l * d.w * d.h) / 3, surface: d.l * d.w + d.l * sl + d.w * sw };
    }
    case 'prism': {
      // Triangular prism: triangle with sides a, b, c and prism length l
      const s = (d.a + d.b + d.c) / 2;
      const base = Math.sqrt(Math.max(0, s * (s - d.a) * (s - d.b) * (s - d.c)));
      return { volume: base * d.l, surface: 2 * base + (d.a + d.b + d.c) * d.l };
    }
    case 'capsule':
      return { volume: pi * d.r ** 2 * ((4 / 3) * d.r + d.h), surface: 2 * pi * d.r * (2 * d.r + d.h) };
    case 'frustum': {
      // Cone frustum with radii R (bottom) and r (top)
      const s = Math.hypot(d.R - d.r, d.h);
      return { volume: (pi * d.h * (d.R ** 2 + d.R * d.r + d.r ** 2)) / 3, surface: pi * (d.R + d.r) * s + pi * (d.R ** 2 + d.r ** 2), slant: s };
    }
  }
}

// ---------- Coordinates ----------

export function slopeOf(x1: number, y1: number, x2: number, y2: number) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const m = dx === 0 ? Infinity : dy / dx;
  return { m, dx, dy, angle: (Math.atan2(dy, dx) * 180) / Math.PI, distance: Math.hypot(dx, dy), intercept: Number.isFinite(m) ? y1 - m * x1 : NaN, grade: Number.isFinite(m) ? m * 100 : Infinity };
}

export const EARTH_KM = 6371.0088;
/** Great-circle distance (haversine) and initial bearing between two latitude/longitude points */
export function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const p1 = lat1 * rad;
  const p2 = lat2 * rad;
  const dp = (lat2 - lat1) * rad;
  const dl = (lon2 - lon1) * rad;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const km = 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  const bearing = ((Math.atan2(y, x) / rad) + 360) % 360;
  return { km, miles: km / 1.609344, nauticalMiles: km / 1.852, bearing };
}

// ---------- Sequences ----------

export function fibonacci(n: number): bigint {
  let a = 0n;
  let b = 1n;
  for (let i = 0; i < n; i++) [a, b] = [b, a + b];
  return a;
}

export type SequenceKind = 'arithmetic' | 'geometric' | 'quadratic' | 'fibonacci';
/** Recognise a sequence from its first terms */
export function detectSequence(xs: number[]): { kind: SequenceKind; next: (k: number) => number; rule: string } | null {
  const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  if (xs.length < 3) return null;
  const d = xs[1] - xs[0];
  if (xs.every((x, i) => i === 0 || close(x - xs[i - 1], d))) return { kind: 'arithmetic', next: (k) => xs[0] + (k - 1) * d, rule: `aₙ = ${xs[0]} + (n − 1) × ${Number(d.toPrecision(12))}` };
  if (xs[0] !== 0) {
    const r = xs[1] / xs[0];
    if (xs.every((x, i) => i === 0 || close(x, xs[i - 1] * r))) return { kind: 'geometric', next: (k) => xs[0] * r ** (k - 1), rule: `aₙ = ${xs[0]} × ${Number(r.toPrecision(12))}^(n − 1)` };
  }
  if (xs.length >= 4) {
    const d1 = xs.slice(1).map((x, i) => x - xs[i]);
    const d2 = d1.slice(1).map((x, i) => x - d1[i]);
    if (d2.every((x) => close(x, d2[0]))) {
      // aₙ = A n² + B n + C fitted to the first three terms
      const A = d2[0] / 2;
      const B = d1[0] - 3 * A;
      const C = xs[0] - A - B;
      return { kind: 'quadratic', next: (k) => A * k * k + B * k + C, rule: `aₙ = ${Number(A.toPrecision(12))}n² + ${Number(B.toPrecision(12))}n + ${Number(C.toPrecision(12))}` };
    }
  }
  if (xs.slice(2).every((x, i) => close(x, xs[i] + xs[i + 1]))) {
    return {
      kind: 'fibonacci',
      next: (k) => {
        let a = xs[0];
        let b = xs[1];
        for (let i = 1; i < k; i++) [a, b] = [b, a + b];
        return a;
      },
      rule: 'Each term is the sum of the two before it',
    };
  }
  return null;
}

// ---------- Binary / hexadecimal arithmetic ----------

export type BaseOp = '+' | '-' | '*' | '/' | '%' | 'and' | 'or' | 'xor' | 'not' | 'shl' | 'shr';
export function parseInBase(text: string, base: 2 | 8 | 16): bigint | null {
  const s = text.trim().toLowerCase().replace(/^(0b|0x|0o)/, '').replace(/[\s_]/g, '');
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const valid = { 2: /^[01]+$/, 8: /^[0-7]+$/, 16: /^[0-9a-f]+$/ }[base];
  if (!valid.test(body)) return null;
  const prefix = { 2: '0b', 8: '0o', 16: '0x' }[base];
  const v = BigInt(prefix + body);
  return neg ? -v : v;
}
export const toBase = (v: bigint, base: number) => (v < 0n ? `-${(-v).toString(base)}` : v.toString(base)).toUpperCase();

export function baseOp(a: bigint, op: BaseOp, b: bigint, bits = 32): { value: bigint; remainder?: bigint } {
  switch (op) {
    case '+':
      return { value: a + b };
    case '-':
      return { value: a - b };
    case '*':
      return { value: a * b };
    case '/':
      if (b === 0n) throw new Error('Division by zero');
      return { value: a / b, remainder: a % b };
    case '%':
      if (b === 0n) throw new Error('Division by zero');
      return { value: a % b };
    case 'and':
      return { value: a & b };
    case 'or':
      return { value: a | b };
    case 'xor':
      return { value: a ^ b };
    case 'not': {
      // Bitwise NOT within a fixed width
      const mask = (1n << BigInt(bits)) - 1n;
      return { value: ~a & mask };
    }
    case 'shl':
      return { value: a << b };
    case 'shr':
      return { value: a >> b };
  }
}

// ---------- Big numbers (exact decimal arithmetic) ----------

export interface Dec {
  int: bigint;
  scale: number;
}
export function parseDec(text: string): Dec | null {
  const s = text.trim().replace(/[,\s_]/g, '');
  const m = s.match(/^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i);
  if (!m || (!m[2] && !m[3])) return null;
  const frac = m[3] ?? '';
  let int = BigInt((m[2] || '0') + frac);
  let scale = frac.length - Number(m[4] ?? 0);
  if (scale < 0) {
    int *= 10n ** BigInt(-scale);
    scale = 0;
  }
  return { int: m[1] === '-' ? -int : int, scale };
}
const align = (a: Dec, b: Dec): [bigint, bigint, number] => {
  const s = Math.max(a.scale, b.scale);
  return [a.int * 10n ** BigInt(s - a.scale), b.int * 10n ** BigInt(s - b.scale), s];
};
export function decToString(d: Dec): string {
  const neg = d.int < 0n;
  let digits = (neg ? -d.int : d.int).toString();
  if (d.scale > 0) {
    digits = digits.padStart(d.scale + 1, '0');
    const whole = digits.slice(0, -d.scale);
    const frac = digits.slice(-d.scale).replace(/0+$/, '');
    digits = frac ? `${whole}.${frac}` : whole;
  }
  return (neg && digits !== '0' ? '-' : '') + digits;
}
export function decOp(a: Dec, op: '+' | '-' | '*' | '/' | '^' | 'mod', b: Dec, precision = 50): Dec {
  if (op === '+' || op === '-') {
    const [x, y, s] = align(a, b);
    return { int: op === '+' ? x + y : x - y, scale: s };
  }
  if (op === '*') return { int: a.int * b.int, scale: a.scale + b.scale };
  if (op === '/') {
    if (b.int === 0n) throw new Error('Division by zero');
    // a / b = (a.int / 10^as) / (b.int / 10^bs); scale the numerator up for `precision` decimal places
    const num = a.int * 10n ** BigInt(precision + b.scale);
    return { int: num / b.int, scale: precision + a.scale };
  }
  if (op === 'mod') {
    const [x, y, s] = align(a, b);
    if (y === 0n) throw new Error('Division by zero');
    return { int: x % y, scale: s };
  }
  // Power: whole-number exponents only
  if (b.scale !== 0 && b.int % 10n ** BigInt(b.scale) !== 0n) throw new Error('Use a whole-number exponent');
  const e = Number(b.int / 10n ** BigInt(b.scale));
  if (e < 0 || e > 10000) throw new Error('Use an exponent from 0 to 10,000');
  return { int: a.int ** BigInt(e), scale: a.scale * e };
}

// ---------- Long division ----------

export function longDivision(dividend: bigint, divisor: bigint, maxDecimals = 20) {
  if (divisor === 0n) throw new Error('Division by zero');
  const neg = dividend < 0n !== divisor < 0n;
  const n = dividend < 0n ? -dividend : dividend;
  const d = divisor < 0n ? -divisor : divisor;
  const digits = n.toString();
  const steps: { bring: bigint; q: bigint; product: bigint; rem: bigint }[] = [];
  let rem = 0n;
  let quotient = '';
  for (const ch of digits) {
    const bring = rem * 10n + BigInt(ch);
    const q = bring / d;
    rem = bring - q * d;
    quotient += q.toString();
    steps.push({ bring, q, product: q * d, rem });
  }
  const whole = n / d;
  const remainder = n % d;
  // Decimal expansion with repeating-cycle detection
  let r = remainder;
  const seen = new Map<string, number>();
  let decimals = '';
  let repeatAt = -1;
  while (r !== 0n && decimals.length < maxDecimals) {
    const key = r.toString();
    if (seen.has(key)) {
      repeatAt = seen.get(key)!;
      break;
    }
    seen.set(key, decimals.length);
    r *= 10n;
    decimals += (r / d).toString();
    r %= d;
  }
  const sign = neg && (whole !== 0n || remainder !== 0n) ? '-' : '';
  const decimal = `${sign}${whole}${decimals ? `.${decimals}` : ''}${r !== 0n && repeatAt < 0 ? '…' : ''}`;
  const repeating = repeatAt >= 0 ? `${sign}${whole}.${decimals.slice(0, repeatAt)}(${decimals.slice(repeatAt)})` : null;
  return { whole: neg ? -whole : whole, remainder, steps, decimal, repeating, quotientDigits: quotient.replace(/^0+(?=\d)/, '') };
}

// ---------- Matrices ----------

export type Matrix = number[][];
export function parseMatrix(text: string): Matrix | null {
  const rows = text
    .split(/\r?\n|;/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/[\s,]+/).filter(Boolean).map(Number));
  if (!rows.length || rows.some((r) => r.length !== rows[0].length || r.some((v) => !Number.isFinite(v)))) return null;
  return rows;
}
export const transpose = (a: Matrix) => a[0].map((_, j) => a.map((r) => r[j]));
export function matMul(a: Matrix, b: Matrix): Matrix {
  return a.map((row) => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
}
/** Determinant, rank and inverse by Gaussian elimination with partial pivoting */
export function eliminate(a: Matrix) {
  const n = a.length;
  const m = a[0].length;
  const w = a.map((r, i) => [...r, ...(n === m ? a.map((_, j) => (i === j ? 1 : 0)) : [])]);
  let det = 1;
  let rank = 0;
  const eps = 1e-12;
  for (let col = 0, row = 0; col < m && row < n; col++) {
    let piv = row;
    for (let i = row + 1; i < n; i++) if (Math.abs(w[i][col]) > Math.abs(w[piv][col])) piv = i;
    if (Math.abs(w[piv][col]) < eps) {
      det = 0;
      continue;
    }
    if (piv !== row) {
      [w[piv], w[row]] = [w[row], w[piv]];
      det = -det;
    }
    const p = w[row][col];
    det *= p;
    for (let j = 0; j < w[row].length; j++) w[row][j] /= p;
    for (let i = 0; i < n; i++) {
      if (i === row) continue;
      const f = w[i][col];
      if (f) for (let j = 0; j < w[i].length; j++) w[i][j] -= f * w[row][j];
    }
    row++;
    rank++;
  }
  const square = n === m;
  const invertible = square && rank === n;
  return { det: square ? (rank === n ? det : 0) : NaN, rank, inverse: invertible ? w.map((r) => r.slice(m)) : null };
}

// ---------- Decay ----------

/** Exponential decay: N(t) = N₀ × (1/2)^(t / T½) */
export function halfLife(o: { solve: 'remaining' | 'halfLife' | 'time' | 'initial'; n0?: number; nt?: number; t?: number; half?: number }) {
  let { n0 = 0, nt = 0, t = 0, half = 0 } = o;
  if (o.solve === 'remaining') nt = n0 * 0.5 ** (t / half);
  else if (o.solve === 'initial') n0 = nt / 0.5 ** (t / half);
  else if (o.solve === 'time') t = half * Math.log2(n0 / nt);
  else half = (t * Math.LN2) / Math.log(n0 / nt);
  const lambda = Math.LN2 / half;
  return { n0, nt, t, half, lambda, meanLife: 1 / lambda, fractionLeft: nt / n0 };
}
