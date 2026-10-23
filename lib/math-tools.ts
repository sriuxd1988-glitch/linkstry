/**
 * Math, education and date/time maths (Batch C6). Pure functions, unit-tested.
 */

// ---------- Numbers ----------

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const gcdBig = (a: bigint, b: bigint): bigint => {
  while (b) [a, b] = [b, a % b];
  return a < 0n ? -a : a;
};

/** Prime factorisation by trial division (fine up to ~10^15) */
export function primeFactors(n: number): [number, number][] {
  const out: [number, number][] = [];
  let m = n;
  const take = (p: number) => {
    let k = 0;
    while (m % p === 0) {
      m /= p;
      k++;
    }
    if (k) out.push([p, k]);
  };
  take(2);
  take(3);
  for (let p = 5; p * p <= m; p += 6) {
    take(p);
    take(p + 2);
  }
  if (m > 1) out.push([m, 1]);
  return out;
}
export const isPrime = (n: number) => n >= 2 && Number.isInteger(n) && primeFactors(n).length === 1 && primeFactors(n)[0][1] === 1;
export const nextPrime = (n: number) => {
  let k = Math.max(2, Math.floor(n) + 1);
  while (!isPrime(k)) k++;
  return k;
};
export const prevPrime = (n: number) => {
  let k = Math.ceil(n) - 1;
  while (k >= 2 && !isPrime(k)) k--;
  return k >= 2 ? k : null;
};
export const divisorCount = (f: [number, number][]) => f.reduce((s, [, k]) => s * (k + 1), 1);
export function divisors(n: number, limit = 200): number[] | null {
  if (divisorCount(primeFactors(n)) > limit) return null;
  const out: number[] = [];
  for (let i = 1; i * i <= n; i++) if (n % i === 0) out.push(i, ...(i * i === n ? [] : [n / i]));
  return out.sort((a, b) => a - b);
}
export const factorString = (f: [number, number][]) => f.map(([p, k]) => (k > 1 ? `${p}^${k}` : `${p}`)).join(' × ');

export function lcmGcf(nums: number[]) {
  const g = nums.reduce((a, b) => gcd(a, b));
  const l = nums.map(BigInt).reduce((a, b) => (a / gcdBig(a, b)) * b);
  return { gcf: g, lcm: l, factors: nums.map((n) => ({ n, f: primeFactors(n) })) };
}

// ---------- Fractions ----------

export interface Fraction {
  n: number;
  d: number;
}
export function simplify(f: Fraction): Fraction {
  if (f.d === 0) throw new Error('Division by zero');
  const g = gcd(f.n, f.d) || 1;
  const sign = f.d < 0 ? -1 : 1;
  return { n: (sign * f.n) / g, d: (sign * f.d) / g };
}

/** "3/4", "-1 1/2", "2", "0.75" → fraction */
export function parseFraction(text: string): Fraction | null {
  const s = text.trim().replace(/\s+/g, ' ');
  let m = s.match(/^(-?)(\d+) (\d+)\/(\d+)$/);
  if (m) {
    const [whole, n, d] = [Number(m[2]), Number(m[3]), Number(m[4])];
    if (!d) return null;
    return simplify({ n: (m[1] ? -1 : 1) * (whole * d + n), d });
  }
  m = s.match(/^(-?\d+)\/(-?\d+)$/);
  if (m) return Number(m[2]) ? simplify({ n: Number(m[1]), d: Number(m[2]) }) : null;
  m = s.match(/^(-?)(\d*)\.?(\d*)$/);
  if (m && (m[2] || m[3])) {
    const d = 10 ** m[3].length;
    return simplify({ n: (m[1] ? -1 : 1) * Number(`${m[2] || 0}${m[3]}`), d });
  }
  return null;
}

export type FractionOp = '+' | '-' | '×' | '÷';
export function fractionOp(a: Fraction, op: FractionOp, b: Fraction): Fraction {
  switch (op) {
    case '+':
      return simplify({ n: a.n * b.d + b.n * a.d, d: a.d * b.d });
    case '-':
      return simplify({ n: a.n * b.d - b.n * a.d, d: a.d * b.d });
    case '×':
      return simplify({ n: a.n * b.n, d: a.d * b.d });
    case '÷':
      if (b.n === 0) throw new Error('Division by zero');
      return simplify({ n: a.n * b.d, d: a.d * b.n });
  }
}
export const fracText = (f: Fraction) => (f.d === 1 ? `${f.n}` : `${f.n}/${f.d}`);
export function mixedText(f: Fraction) {
  if (f.d === 1 || Math.abs(f.n) < f.d) return fracText(f);
  const whole = Math.trunc(f.n / f.d);
  const rest = Math.abs(f.n % f.d);
  return rest ? `${whole} ${rest}/${f.d}` : `${whole}`;
}
export const lcmNum = (a: number, b: number) => (a / gcd(a, b)) * b;

// ---------- Algebra & geometry ----------

export function quadratic(a: number, b: number, c: number) {
  const disc = b * b - 4 * a * c;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  if (disc >= 0) {
    const s = Math.sqrt(disc);
    const r1 = (-b + s) / (2 * a);
    const r2 = (-b - s) / (2 * a);
    return { disc, kind: disc === 0 ? ('one' as const) : ('two' as const), roots: [r1, r2].sort((x, y) => x - y), vertex: [vx, vy] as const };
  }
  return { disc, kind: 'complex' as const, re: vx, im: Math.sqrt(-disc) / (2 * Math.abs(a)), vertex: [vx, vy] as const };
}

const RAD = Math.PI / 180;
export function triangleFromSides(a: number, b: number, c: number) {
  if (a + b <= c || a + c <= b || b + c <= a) return null;
  const A = Math.acos((b * b + c * c - a * a) / (2 * b * c)) / RAD;
  const B = Math.acos((a * a + c * c - b * b) / (2 * a * c)) / RAD;
  const C = 180 - A - B;
  const s = (a + b + c) / 2;
  const area = Math.sqrt(s * (s - a) * (s - b) * (s - c));
  return { a, b, c, A, B, C, area, perimeter: a + b + c };
}
export function triangleSAS(a: number, b: number, Cdeg: number) {
  const c = Math.sqrt(a * a + b * b - 2 * a * b * Math.cos(Cdeg * RAD));
  return triangleFromSides(a, b, c);
}
/** Two angles and one side (the side opposite the first angle) */
export function triangleAAS(Adeg: number, Bdeg: number, a: number) {
  const Cdeg = 180 - Adeg - Bdeg;
  if (Cdeg <= 0) return null;
  const k = a / Math.sin(Adeg * RAD);
  return triangleFromSides(a, k * Math.sin(Bdeg * RAD), k * Math.sin(Cdeg * RAD));
}
export function triangleType(t: { a: number; b: number; c: number; A: number; B: number; C: number }) {
  const eq = (x: number, y: number) => Math.abs(x - y) < 1e-9 * Math.max(x, y);
  const sides = eq(t.a, t.b) && eq(t.b, t.c) ? 'Equilateral' : eq(t.a, t.b) || eq(t.b, t.c) || eq(t.a, t.c) ? 'Isosceles' : 'Scalene';
  const max = Math.max(t.A, t.B, t.C);
  const angles = Math.abs(max - 90) < 1e-7 ? 'right' : max > 90 ? 'obtuse' : 'acute';
  return `${sides}, ${angles}`;
}

export function circle(from: 'radius' | 'diameter' | 'circumference' | 'area', v: number) {
  const r = from === 'radius' ? v : from === 'diameter' ? v / 2 : from === 'circumference' ? v / (2 * Math.PI) : Math.sqrt(v / Math.PI);
  return { r, d: 2 * r, c: 2 * Math.PI * r, area: Math.PI * r * r };
}

// ---------- Counting ----------

export function factorialBig(n: number): bigint {
  let f = 1n;
  for (let i = 2n; i <= BigInt(n); i++) f *= i;
  return f;
}
export function permutations(n: number, r: number, repeat: boolean): bigint {
  if (repeat) return BigInt(n) ** BigInt(r);
  let p = 1n;
  for (let i = 0; i < r; i++) p *= BigInt(n - i);
  return p;
}
export function combinations(n: number, r: number, repeat: boolean): bigint {
  if (repeat) return combinations(n + r - 1, r, false);
  const k = Math.min(r, n - r);
  let c = 1n;
  for (let i = 1; i <= k; i++) c = (c * BigInt(n - k + i)) / BigInt(i);
  return c;
}
/** 1234567 → "1,234,567"; very long numbers also get scientific form */
export function bigText(v: bigint) {
  const s = v.toString();
  const grouped = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return s.length > 15 ? `${s[0]}.${s.slice(1, 6)} × 10^${s.length - 1}` : grouped;
}

// ---------- Ratios & rounding ----------

export function simplifyRatio(parts: number[]) {
  // Scale decimals to whole numbers first
  const decimals = Math.max(...parts.map((p) => (String(p).split('.')[1] ?? '').length));
  const ints = parts.map((p) => Math.round(p * 10 ** decimals));
  const g = ints.reduce((a, b) => gcd(a, b));
  return ints.map((p) => p / (g || 1));
}

export type RoundMethod = 'half-up' | 'half-even' | 'up' | 'down' | 'truncate';
/** Round to `places` decimals (negative places round to tens, hundreds...) using exact decimal shifting */
export function roundTo(x: number, places: number, method: RoundMethod = 'half-up'): number {
  const shift = (v: number, p: number) => Number(`${v}e${p}`);
  const s = Number.isFinite(shift(x, places)) ? shift(x, places) : x * 10 ** places;
  let r: number;
  switch (method) {
    case 'up':
      r = Math.ceil(s);
      break;
    case 'down':
      r = Math.floor(s);
      break;
    case 'truncate':
      r = Math.trunc(s);
      break;
    case 'half-even': {
      const f = Math.floor(s);
      const diff = s - f;
      r = Math.abs(diff - 0.5) < 1e-9 ? (f % 2 === 0 ? f : f + 1) : Math.round(s);
      break;
    }
    default:
      r = Math.sign(s) * Math.round(Math.abs(s));
  }
  const out = shift(r, -places);
  return Number.isFinite(out) ? out : r / 10 ** places;
}
export const roundSig = (x: number, sig: number, method: RoundMethod = 'half-up') => (x === 0 ? 0 : roundTo(x, sig - 1 - Math.floor(Math.log10(Math.abs(x))), method));
export const roundToMultiple = (x: number, m: number, method: RoundMethod = 'half-up') => {
  const q = x / m;
  const r = method === 'up' ? Math.ceil(q) : method === 'down' ? Math.floor(q) : method === 'truncate' ? Math.trunc(q) : roundTo(q, 0, method);
  return Number((r * m).toPrecision(15));
};

/** "4.5 × 10^3", "4.5e3", "0.00045", "1,23,000" → number */
export function parseNumberText(text: string): number | null {
  const s = text.trim().replace(/,/g, '').replace(/\s+/g, '');
  const m = s.match(/^(-?\d*\.?\d+)(?:[x×*]10\^?\(?(-?\d+)\)?)$/i);
  if (m) return Number(`${m[1]}e${m[2]}`);
  if (/^-?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return Number(s);
  return null;
}
/** Significant figures in a typed number: leading zeros never count; trailing zeros count only after a decimal point */
export function sigFigs(text: string): number {
  const s = text.trim().replace(/^[-+]/, '').replace(/,/g, '').split(/e|×|x/i)[0];
  const digits = s.replace('.', '').replace(/^0+/, '');
  if (!digits) return 1;
  return s.includes('.') ? digits.length : digits.replace(/0+$/, '').length || 1;
}
export function scientific(x: number, sig?: number) {
  if (x === 0) return { mantissa: 0, exponent: 0, engMantissa: 0, engExponent: 0 };
  let exponent = Math.floor(Math.log10(Math.abs(x)));
  let mantissa = x / 10 ** exponent;
  if (sig) mantissa = roundSig(mantissa, sig);
  if (Math.abs(mantissa) >= 10) {
    mantissa /= 10;
    exponent += 1;
  }
  const engExponent = Math.floor(exponent / 3) * 3;
  return { mantissa: Number(mantissa.toPrecision(15)), exponent, engMantissa: Number((x / 10 ** engExponent).toPrecision(15)), engExponent };
}

// ---------- Education ----------

export const CGPA_SCALES: Record<string, { label: string; toPercent: (g: number) => number; formula: string }> = {
  cbse: { label: 'CBSE (CGPA × 9.5)', toPercent: (g) => g * 9.5, formula: 'Percentage = CGPA × 9.5' },
  aicte: { label: 'AICTE / VTU / most engineering colleges ((CGPA − 0.75) × 10)', toPercent: (g) => (g - 0.75) * 10, formula: 'Percentage = (CGPA − 0.75) × 10' },
  anna: { label: 'Anna University and others (CGPA × 10)', toPercent: (g) => g * 10, formula: 'Percentage = CGPA × 10' },
  mumbai: { label: 'University of Mumbai (7.1 × CGPA + 11)', toPercent: (g) => 7.1 * g + 11, formula: 'Percentage = 7.1 × CGPA + 11' },
};

export function weightedGpa(rows: { gpa: number; credits: number }[]) {
  const credits = rows.reduce((s, r) => s + r.credits, 0);
  return { credits, points: rows.reduce((s, r) => s + r.gpa * r.credits, 0), cgpa: credits ? rows.reduce((s, r) => s + r.gpa * r.credits, 0) / credits : 0 };
}

/** CBSE 9-point grades by percentage */
export const CBSE_GRADES: [number, string, number][] = [
  [91, 'A1', 10],
  [81, 'A2', 9],
  [71, 'B1', 8],
  [61, 'B2', 7],
  [51, 'C1', 6],
  [41, 'C2', 5],
  [33, 'D', 4],
  [0, 'E (needs improvement)', 0],
];
export const cbseGrade = (pct: number) => CBSE_GRADES.find(([min]) => Math.round(pct) >= min)!;
export const division = (pct: number) => (pct >= 75 ? 'First class with distinction' : pct >= 60 ? 'First class' : pct >= 50 ? 'Second class' : pct >= 35 ? 'Pass class' : 'Below pass marks');

export function attendance(attended: number, total: number, requiredPct: number) {
  const pct = total ? (attended * 100) / total : 0;
  const mustAttend = pct >= requiredPct ? 0 : Math.ceil((requiredPct * total - 100 * attended) / (100 - requiredPct));
  const canSkip = pct < requiredPct ? 0 : Math.floor((100 * attended - requiredPct * total) / requiredPct);
  return { pct, mustAttend, canSkip };
}

export const finalNeeded = (current: number, finalWeight: number, target: number) => (target - current * (1 - finalWeight / 100)) / (finalWeight / 100);

// ---------- Date & time ----------

export const isLeap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

const DAY = 86400000;
export const isoToDay = (iso: string) => {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / DAY) : NaN;
};
export const dayToDate = (day: number) => new Date(day * DAY);
/** 0 = Sunday ... 6 = Saturday */
export const weekday = (day: number) => dayToDate(day).getUTCDay();

export type WeekendRule = 'sat-sun' | 'sun' | 'second-fourth-sat' | 'fri-sat' | 'none';
export function isWeekend(day: number, rule: WeekendRule) {
  const wd = weekday(day);
  switch (rule) {
    case 'sat-sun':
      return wd === 0 || wd === 6;
    case 'sun':
      return wd === 0;
    case 'fri-sat':
      return wd === 5 || wd === 6;
    case 'second-fourth-sat': {
      if (wd === 0) return true;
      if (wd !== 6) return false;
      const nth = Math.ceil(dayToDate(day).getUTCDate() / 7);
      return nth === 2 || nth === 4;
    }
    default:
      return false;
  }
}

export function workingDays(start: number, end: number, rule: WeekendRule, holidays: Set<number>, includeEnd = true) {
  const last = includeEnd ? end : end - 1;
  let work = 0;
  let weekends = 0;
  let holidayDays = 0;
  const byMonth = new Map<string, number>();
  for (let d = start; d <= last; d++) {
    if (isWeekend(d, rule)) weekends++;
    else if (holidays.has(d)) holidayDays++;
    else {
      work++;
      const k = dayToDate(d).toISOString().slice(0, 7);
      byMonth.set(k, (byMonth.get(k) ?? 0) + 1);
    }
  }
  return { calendar: Math.max(0, last - start + 1), work, weekends, holidayDays, byMonth: [...byMonth.entries()] };
}

/** ISO 8601 week: weeks start on Monday; week 1 contains the year's first Thursday */
export function isoWeek(day: number) {
  const d = dayToDate(day);
  const wd = (d.getUTCDay() + 6) % 7; // Monday = 0
  const thursday = day - wd + 3;
  const year = dayToDate(thursday).getUTCFullYear();
  const jan1 = Math.round(Date.UTC(year, 0, 1) / DAY);
  return { week: Math.floor((thursday - jan1) / 7) + 1, year, monday: day - wd, sunday: day - wd + 6 };
}
export const dayOfYear = (day: number) => {
  const y = dayToDate(day).getUTCFullYear();
  return day - Math.round(Date.UTC(y, 0, 1) / DAY) + 1;
};

/** "1:30", "1:30:15", "90" (minutes), "-0:45", "2h 15m" → seconds */
export function parseDuration(text: string): number | null {
  const s = text.trim().toLowerCase();
  if (!s) return null;
  const sign = s.startsWith('-') ? -1 : 1;
  const body = s.replace(/^[-+]\s*/, '');
  let m = body.match(/^(\d+):(\d{1,2})(?::(\d{1,2}(?:\.\d+)?))?$/);
  if (m) return sign * (Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] ?? 0));
  m = body.match(/^(?:(\d+(?:\.\d+)?)\s*d)?\s*(?:(\d+(?:\.\d+)?)\s*h)?\s*(?:(\d+(?:\.\d+)?)\s*m(?:in)?)?\s*(?:(\d+(?:\.\d+)?)\s*s)?$/);
  if (m && (m[1] || m[2] || m[3] || m[4])) return sign * (Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0));
  if (/^\d+(\.\d+)?$/.test(body)) return sign * Number(body) * 60;
  return null;
}
export function durationText(sec: number) {
  const sign = sec < 0 ? '−' : '';
  let s = Math.round(Math.abs(sec));
  const h = Math.floor(s / 3600);
  s -= h * 3600;
  const m = Math.floor(s / 60);
  s -= m * 60;
  return `${sign}${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
