import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, table, optionalText, bool } from '../define';
import {
  CBSE_GRADES,
  CGPA_SCALES,
  attendance,
  bigText,
  cbseGrade,
  circle,
  combinations,
  dayOfYear,
  dayToDate,
  divisorCount,
  divisors,
  division,
  durationText,
  factorString,
  finalNeeded,
  fracText,
  fractionOp,
  isLeap,
  isPrime,
  isoToDay,
  isoWeek,
  lcmGcf,
  lcmNum,
  mixedText,
  nextPrime,
  parseDuration,
  parseFraction,
  parseNumberText,
  permutations,
  prevPrime,
  primeFactors,
  quadratic,
  roundSig,
  roundTo,
  roundToMultiple,
  scientific,
  sigFigs,
  simplifyRatio,
  triangleAAS,
  triangleFromSides,
  triangleSAS,
  triangleType,
  weekday,
  weightedGpa,
  workingDays,
  type FractionOp,
  type RoundMethod,
  type WeekendRule,
} from '@/lib/math-tools';

/**
 * Math, education and date/time calculators (Batch C6). Browser-side.
 */

const n = (min: number, max: number, label: string) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number({ required_error: `Enter ${label}`, invalid_type_error: `Enter ${label}` }).finite(`Enter ${label}`).min(min, `${label[0].toUpperCase()}${label.slice(1)} must be at least ${min}`).max(max, `${label[0].toUpperCase()}${label.slice(1)} can be at most ${max}`)
  );
const opt = (min = -1e300, max = 1e300) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite().min(min).max(max).optional());
const text = (label: string) => z.string({ required_error: `Enter ${label}` }).trim().min(1, `Enter ${label}`);
const date = (label: string) => z.string({ required_error: `Enter ${label}` }).regex(/^\d{4}-\d{2}-\d{2}$/, `Enter ${label}`);

/** Readable number: up to 10 significant digits, scientific form when very large or small */
function f(v: number, sig = 10): string {
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  if (v === 0) return '0';
  const a = Math.abs(v);
  if (a >= 1e15 || a < 1e-6) {
    const s = scientific(v, Math.min(sig, 8));
    return `${s.mantissa} × 10^${s.exponent}`;
  }
  return Number(v.toPrecision(sig)).toLocaleString('en-US', { maximumFractionDigits: 10 });
}
const deg = (v: number) => `${f(v, 6)}°`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const fmtDay = (day: number, withWeekday = false) => {
  const d = dayToDate(day);
  return `${withWeekday ? `${WEEKDAYS[d.getUTCDay()].slice(0, 3)}, ` : ''}${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const todayDay = () => {
  const d = new Date();
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
};

function numberList(textValue: string, label: string) {
  const parts = textValue.split(/[\s,;]+/).filter(Boolean);
  const nums = parts.map(Number);
  if (!parts.length) throw new ToolError(`Enter ${label}`, 'MISSING_INPUT');
  if (nums.some((v) => !Number.isFinite(v))) throw new ToolError(`"${parts[nums.findIndex((v) => !Number.isFinite(v))]}" is not a number`, 'INVALID_INPUT');
  return nums;
}

export const processors: ProcessorMap = {
  // ---------- Math ----------
  'fraction-calculator': defineProcessor(
    z.object({ a: text('the first fraction'), op: z.enum(['+', '-', '×', '÷', 'simplify']).optional().default('+'), b: z.string().optional().default('') }),
    (o) => {
      const a = parseFraction(o.a);
      if (!a) throw new ToolError(`"${o.a}" is not a fraction - write it like 3/4, 1 1/2 or 0.75`, 'INVALID_INPUT');
      if (o.op === 'simplify') {
        return {
          result: `${o.a} = ${fracText(a)}`,
          stats: { Simplified: fracText(a), 'Mixed number': mixedText(a), Decimal: f(a.n / a.d), Percentage: `${f((a.n * 100) / a.d, 8)}%` },
          steps: [`Greatest common factor of the top and bottom divides both`, `Result: ${fracText(a)}`],
        };
      }
      const b = parseFraction(o.b);
      if (!b) throw new ToolError(`Enter the second fraction - like 3/4, 1 1/2 or 0.75`, 'INVALID_INPUT');
      let r;
      try {
        r = fractionOp(a, o.op as FractionOp, b);
      } catch {
        throw new ToolError('You cannot divide by zero', 'DIVIDE_BY_ZERO');
      }
      const lcd = lcmNum(a.d, b.d);
      const steps =
        o.op === '+' || o.op === '-'
          ? [`Common denominator: LCM(${a.d}, ${b.d}) = ${lcd}`, `${fracText(a)} = ${(a.n * lcd) / a.d}/${lcd}, ${fracText(b)} = ${(b.n * lcd) / b.d}/${lcd}`, `${(a.n * lcd) / a.d} ${o.op} ${(b.n * lcd) / b.d} = ${(a.n * lcd) / a.d + (o.op === '+' ? 1 : -1) * ((b.n * lcd) / b.d)} → ${(a.n * lcd) / a.d + (o.op === '+' ? 1 : -1) * ((b.n * lcd) / b.d)}/${lcd}`, `Simplified: ${fracText(r)}`]
          : o.op === '×'
            ? [`Multiply tops and bottoms: (${a.n} × ${b.n}) / (${a.d} × ${b.d}) = ${a.n * b.n}/${a.d * b.d}`, `Simplified: ${fracText(r)}`]
            : [`Dividing = multiplying by the flipped fraction: ${fracText(a)} × ${b.d}/${b.n}`, `= ${a.n * b.d}/${a.d * b.n}`, `Simplified: ${fracText(r)}`];
      return {
        result: `${fracText(a)} ${o.op} ${fracText(b)} = ${fracText(r)}`,
        stats: { Answer: fracText(r), 'Mixed number': mixedText(r), Decimal: f(r.n / r.d), Percentage: `${f((r.n * 100) / r.d, 8)}%` },
        steps,
      };
    }
  ),

  'lcm-gcf-calculator': defineProcessor(
    z.object({ numbers: text('two or more whole numbers') }),
    (o) => {
      const nums = numberList(o.numbers, 'two or more whole numbers');
      if (nums.length < 2) throw new ToolError('Enter at least two numbers', 'MISSING_INPUT');
      if (nums.length > 30) throw new ToolError('Enter up to 30 numbers', 'TOO_MANY');
      if (nums.some((v) => !Number.isInteger(v) || v < 1 || v > 1e12)) throw new ToolError('Use whole numbers from 1 to 1,000,000,000,000', 'INVALID_INPUT');
      const r = lcmGcf(nums);
      return {
        result: `GCF ${f(r.gcf)}, LCM ${bigText(r.lcm)}`,
        stats: { 'GCF (HCF)': f(r.gcf), LCM: bigText(r.lcm), 'Product of the numbers': bigText(nums.map(BigInt).reduce((a, b) => a * b)) },
        steps: [...r.factors.map((x) => `${x.n} = ${factorString(x.f) || '1'}`), 'GCF = product of the prime factors every number shares (lowest powers)', 'LCM = product of every prime factor that appears (highest powers)'],
        table: table(['Number', 'Prime factors', 'Divided by GCF', `LCM ÷ number`], r.factors.map((x) => [f(x.n), factorString(x.f) || '1', f(x.n / r.gcf), bigText(r.lcm / BigInt(x.n))])),
      };
    }
  ),

  'prime-number-checker': defineProcessor(
    z.object({ number: n(1, 1e15, 'a whole number') }),
    (o) => {
      if (!Number.isInteger(o.number)) throw new ToolError('Enter a whole number', 'INVALID_INPUT');
      const v = o.number;
      const fac = v > 1 ? primeFactors(v) : [];
      const prime = isPrime(v);
      const divs = v > 1 ? divisors(v) : [1];
      const prev = prevPrime(v);
      return {
        result: prime ? `${f(v)} is a prime number` : v === 1 ? '1 is neither prime nor composite' : `${f(v)} is not prime - ${factorString(fac)}`,
        stats: { 'Prime?': prime ? 'Yes, prime' : v === 1 ? 'No (1 is neither)' : 'No, composite', ...(!prime && v > 1 ? { 'Prime factorisation': factorString(fac), 'Smallest factor': f(fac[0][0]) } : {}), 'Number of divisors': f(v > 1 ? divisorCount(fac) : 1), 'Previous prime': prev ? f(prev) : 'none', 'Next prime': f(nextPrime(v)) },
        steps: prime ? [`Tried dividing by every prime up to √${f(v)} ≈ ${f(Math.floor(Math.sqrt(v)))} - none divides evenly`] : v === 1 ? ['A prime has exactly two divisors; 1 has only one'] : [`${f(v)} ÷ ${fac[0][0]} = ${f(v / fac[0][0])}, so it is not prime`, `Prime factors: ${factorString(fac)}`],
        ...(divs ? { table: table(['Divisor', 'Pair'], divs.filter((d) => d * d <= v).map((d) => [f(d), f(v / d)])) } : { note: 'This number has too many divisors to list.' }),
      };
    }
  ),

  'exponent-calculator': defineProcessor(
    z.object({ mode: z.enum(['power', 'root']).optional().default('power'), base: n(-1e100, 1e100, 'the base'), exponent: n(-1e6, 1e6, 'the exponent') }),
    (o) => {
      if (o.mode === 'root') {
        if (o.exponent === 0) throw new ToolError('The root index cannot be 0', 'INVALID_INPUT');
        const odd = Number.isInteger(o.exponent) && Math.abs(o.exponent) % 2 === 1;
        if (o.base < 0 && !odd) throw new ToolError('Even roots of negative numbers are not real numbers', 'COMPLEX');
        const r = Math.sign(o.base) * Math.abs(o.base) ** (1 / o.exponent);
        const exact = Number.isInteger(Number(r.toPrecision(12)));
        return {
          result: `${o.exponent === 2 ? '√' : `${o.exponent}th root of `}${f(o.base)} = ${f(r)}`,
          stats: { Root: f(r), 'Exact?': exact ? 'Yes, a whole number' : 'No (rounded)', Check: `${f(r)}^${f(o.exponent)} = ${f(Math.sign(r) * Math.abs(r) ** o.exponent)}` },
          steps: [`ⁿ√x = x^(1/n) = ${f(o.base)}^(1/${f(o.exponent)})`, `= ${f(r)}`],
        };
      }
      const r = o.base ** o.exponent;
      if (Number.isNaN(r)) throw new ToolError('A negative number to a fractional power is not a real number', 'COMPLEX');
      return {
        result: `${f(o.base)}^${f(o.exponent)} = ${f(r)}`,
        stats: { Result: f(r), 'Scientific notation': Number.isFinite(r) && r !== 0 ? `${scientific(r, 10).mantissa} × 10^${scientific(r).exponent}` : f(r), ...(Number.isInteger(o.exponent) && o.exponent > 0 && o.exponent <= 12 ? { Expanded: Array(o.exponent).fill(f(o.base)).join(' × ') } : {}) },
        steps: [o.exponent < 0 ? `A negative exponent means 1 divided by the positive power: 1 ÷ ${f(o.base)}^${f(-o.exponent)}` : Number.isInteger(o.exponent) ? `Multiply ${f(o.base)} by itself ${f(o.exponent)} times` : `A fractional exponent p/q means the q-th root raised to p`, `= ${f(r)}`],
        ...(!Number.isFinite(r) ? { note: 'The result is too large to show.' } : {}),
      };
    }
  ),

  'log-calculator': defineProcessor(
    z.object({ x: n(-1e300, 1e300, 'the number'), base: z.enum(['10', 'e', '2', 'custom']).optional().default('10'), customBase: opt(0, 1e300) }),
    (o) => {
      if (o.x <= 0) throw new ToolError('Logarithms are defined only for positive numbers', 'INVALID_INPUT');
      const b = o.base === 'e' ? Math.E : o.base === 'custom' ? o.customBase ?? 0 : Number(o.base);
      if (!(b > 0) || b === 1) throw new ToolError('The base must be positive and not 1', 'INVALID_INPUT');
      const r = Math.log(o.x) / Math.log(b);
      const name = o.base === 'e' ? 'ln' : `log${o.base === 'custom' ? `_${f(b)}` : o.base === '10' ? '' : `₂`}`;
      return {
        result: `${name}(${f(o.x)}) = ${f(r)}`,
        stats: { [`${name}(${f(o.x)})`]: f(r), 'Natural log (ln)': f(Math.log(o.x)), 'Common log (log₁₀)': f(Math.log10(o.x)), 'Binary log (log₂)': f(Math.log2(o.x)) },
        steps: [`log_b(x) = ln(x) ÷ ln(b) = ${f(Math.log(o.x))} ÷ ${f(Math.log(b))} = ${f(r)}`, `Check: ${f(b)}^${f(r)} = ${f(b ** r)}`],
      };
    }
  ),

  'quadratic-equation-solver': defineProcessor(
    z.object({ a: n(-1e12, 1e12, 'a'), b: n(-1e12, 1e12, 'b'), c: n(-1e12, 1e12, 'c') }),
    (o) => {
      if (o.a === 0) throw new ToolError('a cannot be 0 - that is a linear equation (x = −c ÷ b)', 'NOT_QUADRATIC');
      const q = quadratic(o.a, o.b, o.c);
      const [vx, vy] = q.vertex;
      const roots = q.kind === 'complex' ? [`${f(q.re)} + ${f(q.im)}i`, `${f(q.re)} − ${f(q.im)}i`] : q.kind === 'one' ? [f(q.roots[0])] : q.roots.map((r) => f(r));
      const span = q.kind === 'two' ? Math.max(2, (q.roots[1] - q.roots[0]) * 0.75) : Math.max(2, Math.abs(vx) * 0.5 + 2);
      const xs = Array.from({ length: 13 }, (_, i) => vx - span + (2 * span * i) / 12);
      return {
        result: q.kind === 'complex' ? `No real roots: x = ${roots.join(', ')}` : `x = ${roots.join(' or ')}`,
        stats: { [q.kind === 'complex' ? 'Complex roots' : q.kind === 'one' ? 'Root (repeated)' : 'Roots']: roots.join(', '), Discriminant: f(q.disc), Vertex: `(${f(vx)}, ${f(vy)})`, 'Axis of symmetry': `x = ${f(vx)}`, 'Y-intercept': `(0, ${f(o.c)})`, Opens: o.a > 0 ? 'Upward (minimum at the vertex)' : 'Downward (maximum at the vertex)' },
        steps: [`Discriminant b² − 4ac = ${f(o.b)}² − 4 × ${f(o.a)} × ${f(o.c)} = ${f(q.disc)}`, q.disc > 0 ? 'Positive: two real roots' : q.disc === 0 ? 'Zero: one repeated root' : 'Negative: two complex roots', `x = (−b ± √disc) ÷ 2a = (${f(-o.b)} ± √${f(q.disc)}) ÷ ${f(2 * o.a)}`, `x = ${roots.join(', ')}`],
        chart: { type: 'line', labels: xs.map((x) => f(x, 3)), series: [{ name: 'y', values: xs.map((x) => o.a * x * x + o.b * x + o.c) }], format: 'number', xTitle: 'x' },
      };
    }
  ),

  'pythagorean-theorem-calculator': defineProcessor(
    z.object({ solve: z.enum(['c', 'a', 'b']).optional().default('c'), a: opt(0), b: opt(0), c: opt(0) }),
    (o) => {
      let { a, b, c } = o;
      if (o.solve === 'c') {
        if (!a || !b) throw new ToolError('Enter both legs a and b', 'MISSING_INPUT');
        c = Math.hypot(a, b);
      } else {
        const leg = o.solve === 'a' ? b : a;
        if (!leg || !c) throw new ToolError('Enter the hypotenuse c and the other leg', 'MISSING_INPUT');
        if (c <= leg) throw new ToolError('The hypotenuse must be the longest side', 'INVALID_INPUT');
        const other = Math.sqrt(c * c - leg * leg);
        if (o.solve === 'a') a = other;
        else b = other;
      }
      const [A, B, C] = [a!, b!, c!];
      return {
        result: `${o.solve} = ${f(o.solve === 'c' ? C : o.solve === 'a' ? A : B)}`,
        stats: { [o.solve === 'c' ? 'Hypotenuse c' : `Leg ${o.solve}`]: f(o.solve === 'c' ? C : o.solve === 'a' ? A : B), Area: f((A * B) / 2), Perimeter: f(A + B + C), 'Angle α (opposite a)': deg((Math.atan2(A, B) * 180) / Math.PI), 'Angle β (opposite b)': deg((Math.atan2(B, A) * 180) / Math.PI) },
        steps: o.solve === 'c' ? [`c² = a² + b² = ${f(A)}² + ${f(B)}² = ${f(A * A + B * B)}`, `c = √${f(A * A + B * B)} = ${f(C)}`] : [`${o.solve}² = c² − ${o.solve === 'a' ? 'b' : 'a'}² = ${f(C * C)} − ${f(o.solve === 'a' ? B * B : A * A)}`, `${o.solve} = ${f(o.solve === 'a' ? A : B)}`],
        ...(Number.isInteger(A) && Number.isInteger(B) && Number.isInteger(Number(C.toPrecision(12))) ? { note: `${f(A)}, ${f(B)}, ${f(C)} is a Pythagorean triple - all whole numbers.` } : {}),
      };
    }
  ),

  'triangle-calculator': defineProcessor(
    z.object({ mode: z.enum(['sss', 'sas', 'aas']).optional().default('sss'), a: opt(0), b: opt(0), c: opt(0), A: opt(0, 180), B: opt(0, 180), C: opt(0, 180) }),
    (o) => {
      let t;
      if (o.mode === 'sss') {
        if (!o.a || !o.b || !o.c) throw new ToolError('Enter all three sides', 'MISSING_INPUT');
        t = triangleFromSides(o.a, o.b, o.c);
        if (!t) throw new ToolError('These sides cannot make a triangle - each side must be shorter than the other two added together', 'INVALID_INPUT');
      } else if (o.mode === 'sas') {
        if (!o.a || !o.b || !o.C) throw new ToolError('Enter sides a and b and the angle C between them', 'MISSING_INPUT');
        t = triangleSAS(o.a, o.b, o.C)!;
      } else {
        if (!o.A || !o.B || !o.a) throw new ToolError('Enter angles A and B and side a (opposite A)', 'MISSING_INPUT');
        t = triangleAAS(o.A, o.B, o.a);
        if (!t) throw new ToolError('Angles A and B must add up to less than 180°', 'INVALID_INPUT');
      }
      const s = (t.a + t.b + t.c) / 2;
      return {
        result: `Area ${f(t.area)}, perimeter ${f(t.perimeter)}`,
        stats: { Area: f(t.area), Perimeter: f(t.perimeter), Type: triangleType(t), 'Sides a, b, c': `${f(t.a, 6)}, ${f(t.b, 6)}, ${f(t.c, 6)}`, 'Angles A, B, C': `${deg(t.A)}, ${deg(t.B)}, ${deg(t.C)}` },
        steps: [
          o.mode === 'sss' ? 'Angles from the law of cosines: cos A = (b² + c² − a²) ÷ 2bc' : o.mode === 'sas' ? `Third side from the law of cosines: c² = a² + b² − 2ab·cos C → c = ${f(t.c)}` : `C = 180° − A − B = ${deg(t.C)}; other sides from the law of sines: b = a × sin B ÷ sin A`,
          `Heron's formula: s = ${f(s)}; area = √(s(s − a)(s − b)(s − c)) = ${f(t.area)}`,
        ],
        table: table(['', 'Side', 'Opposite angle', 'Height to this side'], [['a', f(t.a), deg(t.A), f((2 * t.area) / t.a)], ['b', f(t.b), deg(t.B), f((2 * t.area) / t.b)], ['c', f(t.c), deg(t.C), f((2 * t.area) / t.c)]]),
      };
    }
  ),

  'circle-calculator': defineProcessor(
    z.object({ from: z.enum(['radius', 'diameter', 'circumference', 'area']).optional().default('radius'), value: n(1e-12, 1e15, 'a value'), angle: opt(0, 360) }),
    (o) => {
      const c = circle(o.from, o.value);
      const arc = o.angle ? (c.c * o.angle) / 360 : undefined;
      return {
        result: `Radius ${f(c.r)}, area ${f(c.area)}`,
        stats: { Radius: f(c.r), Diameter: f(c.d), Circumference: f(c.c), Area: f(c.area), ...(arc !== undefined ? { [`Arc length (${o.angle}°)`]: f(arc), [`Sector area (${o.angle}°)`]: f((c.area * o.angle!) / 360) } : {}) },
        steps: [o.from === 'radius' ? `r = ${f(c.r)}` : o.from === 'diameter' ? `r = d ÷ 2 = ${f(c.r)}` : o.from === 'circumference' ? `r = C ÷ 2π = ${f(c.r)}` : `r = √(A ÷ π) = ${f(c.r)}`, `Circumference = 2πr = ${f(c.c)}`, `Area = πr² = ${f(c.area)}`],
        note: 'π ≈ 3.14159265. Results are in the same unit you entered (area in that unit squared).',
      };
    }
  ),

  'permutation-combination-calculator': defineProcessor(
    z.object({ n: n(0, 10000, 'n'), r: n(0, 10000, 'r'), repeat: bool(false) }),
    (o) => {
      if (!Number.isInteger(o.n) || !Number.isInteger(o.r)) throw new ToolError('n and r must be whole numbers', 'INVALID_INPUT');
      if (!o.repeat && o.r > o.n) throw new ToolError('Without repetition, r cannot be larger than n', 'INVALID_INPUT');
      const p = permutations(o.n, o.r, o.repeat);
      const c = combinations(o.n, o.r, o.repeat);
      return {
        result: `${o.n}P${o.r} = ${bigText(p)}, ${o.n}C${o.r} = ${bigText(c)}`,
        stats: { 'Combinations (order does not matter)': bigText(c), 'Permutations (order matters)': bigText(p) },
        steps: o.repeat
          ? [`Permutations with repetition = n^r = ${o.n}^${o.r} = ${bigText(p)}`, `Combinations with repetition = (n + r − 1)! ÷ (r! (n − 1)!) = ${bigText(c)}`]
          : [`nPr = n! ÷ (n − r)! = ${o.n}! ÷ ${o.n - o.r}! = ${bigText(p)}`, `nCr = n! ÷ (r! (n − r)!) = ${bigText(p)} ÷ ${o.r}! = ${bigText(c)}`],
        note: 'Combinations count selections (a team, a lottery draw); permutations count arrangements (a race result, a PIN).',
      };
    }
  ),

  'ratio-calculator': defineProcessor(
    z.object({ mode: z.enum(['simplify', 'solve', 'divide']).optional().default('simplify'), ratio: z.string().optional().default(''), a: opt(), b: opt(), c: opt(), amount: opt() }),
    (o) => {
      if (o.mode === 'solve') {
        if (o.a === undefined || o.b === undefined || o.c === undefined) throw new ToolError('Enter A, B and C', 'MISSING_INPUT');
        if (o.a === 0) throw new ToolError('A cannot be 0', 'INVALID_INPUT');
        const x = (o.b * o.c) / o.a;
        return {
          result: `${f(o.a)} : ${f(o.b)} = ${f(o.c)} : ${f(x)}`,
          stats: { 'Missing value': f(x), Ratio: `${f(o.a)} : ${f(o.b)}` },
          steps: [`A : B = C : x → x = B × C ÷ A`, `x = ${f(o.b)} × ${f(o.c)} ÷ ${f(o.a)} = ${f(x)}`],
        };
      }
      const parts = numberList(o.ratio.replace(/:/g, ' '), 'a ratio like 16:24');
      if (parts.length < 2) throw new ToolError('Enter a ratio with at least two parts, like 16:24', 'INVALID_INPUT');
      if (parts.some((p) => p < 0)) throw new ToolError('Ratio parts cannot be negative', 'INVALID_INPUT');
      const simple = simplifyRatio(parts);
      const total = simple.reduce((s, p) => s + p, 0);
      if (o.mode === 'divide') {
        if (!o.amount) throw new ToolError('Enter the amount to divide', 'MISSING_INPUT');
        const shares = simple.map((p) => (o.amount! * p) / total);
        return {
          result: `${f(o.amount)} in the ratio ${simple.join(':')} = ${shares.map((s) => f(s)).join(' : ')}`,
          stats: Object.fromEntries(shares.map((s, i) => [`Share ${i + 1}`, f(s)])),
          steps: [`Total parts = ${simple.join(' + ')} = ${total}`, `One part = ${f(o.amount)} ÷ ${total} = ${f(o.amount / total)}`, ...shares.map((s, i) => `Share ${i + 1} = ${simple[i]} × ${f(o.amount! / total)} = ${f(s)}`)],
          chart: { type: 'donut', items: shares.map((s, i) => ({ label: `Share ${i + 1}`, value: s })), format: 'number' },
        };
      }
      return {
        result: `${parts.map((p) => f(p)).join(':')} = ${simple.join(':')}`,
        stats: { 'Simplest form': simple.join(' : '), 'As fractions of the total': simple.map((p) => `${p}/${total}`).join(', '), 'As percentages': simple.map((p) => `${f((p * 100) / total, 4)}%`).join(', '), ...(simple.length === 2 ? { 'As a single number': `${f(simple[0] / simple[1], 6)} : 1` } : {}) },
        steps: [`Divide every part by their greatest common factor`, `${parts.map((p) => f(p)).join(' : ')} → ${simple.join(' : ')}`],
      };
    }
  ),

  'rounding-calculator': defineProcessor(
    z.object({ number: text('a number'), mode: z.enum(['decimals', 'sig', 'multiple']).optional().default('decimals'), places: opt(-15, 15), sig: opt(1, 15), multiple: opt(0), method: z.enum(['half-up', 'half-even', 'up', 'down', 'truncate']).optional().default('half-up') }),
    (o) => {
      const x = parseNumberText(o.number);
      if (x === null) throw new ToolError(`"${o.number}" is not a number`, 'INVALID_INPUT');
      const m = o.method as RoundMethod;
      let r: number;
      let how: string;
      if (o.mode === 'sig') {
        r = roundSig(x, o.sig ?? 3, m);
        how = `${o.sig ?? 3} significant figures`;
      } else if (o.mode === 'multiple') {
        if (!o.multiple) throw new ToolError('Enter the multiple to round to (like 5, 10 or 0.25)', 'MISSING_INPUT');
        r = roundToMultiple(x, o.multiple, m);
        how = `the nearest ${f(o.multiple)}`;
      } else {
        r = roundTo(x, o.places ?? 2, m);
        how = (o.places ?? 2) >= 0 ? `${o.places ?? 2} decimal places` : `the nearest ${f(10 ** -(o.places ?? 2))}`;
      }
      const methods: [RoundMethod, string][] = [['half-up', 'Half up (school rounding)'], ['half-even', "Half to even (banker's)"], ['up', 'Always up (ceiling)'], ['down', 'Always down (floor)'], ['truncate', 'Truncate (towards zero)']];
      const by = (mm: RoundMethod) => (o.mode === 'sig' ? roundSig(x, o.sig ?? 3, mm) : o.mode === 'multiple' ? roundToMultiple(x, o.multiple!, mm) : roundTo(x, o.places ?? 2, mm));
      return {
        result: `${o.number} rounded to ${how} = ${f(r, 15)}`,
        stats: { Rounded: f(r, 15), 'Rounded to': how, Difference: f(r - x, 10) },
        steps: [`Look at the digit after the last one you keep`, m === 'half-up' ? '5 or more rounds up, less than 5 rounds down' : m === 'half-even' ? 'Exactly halfway rounds to the even digit; otherwise to the nearest' : m === 'up' ? 'Always round towards +∞' : m === 'down' ? 'Always round towards −∞' : 'Simply drop the extra digits'],
        table: table(['Method', 'Result'], methods.map(([mm, label]) => [label, f(by(mm), 15)])),
      };
    }
  ),

  'scientific-notation-converter': defineProcessor(
    z.object({ number: text('a number'), sig: opt(1, 15) }),
    (o) => {
      const x = parseNumberText(o.number);
      if (x === null) throw new ToolError(`"${o.number}" is not a number - try 45000, 0.00045, 4.5e4 or 4.5 × 10^4`, 'INVALID_INPUT');
      const s = scientific(x, o.sig);
      const standard = Math.abs(x) < 1e21 && (Math.abs(x) >= 1e-7 || x === 0) ? x.toLocaleString('en-US', { maximumFractionDigits: 20, useGrouping: true }) : `${s.mantissa}e${s.exponent}`;
      return {
        result: `${o.number} = ${s.mantissa} × 10^${s.exponent}`,
        stats: { 'Scientific notation': `${s.mantissa} × 10^${s.exponent}`, 'E notation': `${s.mantissa}e${s.exponent}`, 'Engineering notation': `${s.engMantissa} × 10^${s.engExponent}`, 'Standard form': standard, 'Significant figures (as typed)': String(sigFigs(o.number)) },
        steps: [`Move the decimal point so one non-zero digit is before it: ${s.mantissa}`, `It moved ${Math.abs(s.exponent)} place${Math.abs(s.exponent) === 1 ? '' : 's'} ${s.exponent >= 0 ? 'left, so the power is positive' : 'right, so the power is negative'}: × 10^${s.exponent}`, 'Engineering notation uses powers that are multiples of 3 (thousand, million, milli, micro)'],
      };
    }
  ),

  // ---------- Education ----------
  'cgpa-calculator': defineProcessor(
    z.object({ mode: z.enum(['semesters', 'convert']).optional().default('semesters'), semesters: optionalText(), cgpa: opt(0, 10), scale: z.enum(['cbse', 'aicte', 'anna', 'mumbai']).optional().default('aicte') }),
    (o) => {
      if (o.mode === 'convert') {
        if (o.cgpa === undefined) throw new ToolError('Enter your CGPA', 'MISSING_INPUT');
        const sc = CGPA_SCALES[o.scale];
        const p = sc.toPercent(o.cgpa);
        return {
          result: `CGPA ${f(o.cgpa)} ≈ ${f(p, 4)}%`,
          stats: { Percentage: `${f(p, 4)}%`, Division: division(p) },
          steps: [`${sc.formula} = ${f(p, 4)}%`],
          table: table(['Rule', 'Percentage'], Object.values(CGPA_SCALES).map((s) => [s.label, `${f(s.toPercent(o.cgpa!), 4)}%`])),
          note: 'Universities set their own conversion - check the formula printed on your mark sheet or in your university\'s regulations.',
        };
      }
      const rows = o.semesters
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, k) => {
          const nums = line.split(/[\s,;]+/).map(Number);
          if (!Number.isFinite(nums[0]) || nums[0] < 0 || nums[0] > 10) throw new ToolError(`Line ${k + 1}: write "SGPA, credits" (credits are optional)`, 'INVALID_LINE');
          return { gpa: nums[0], credits: Number.isFinite(nums[1]) && nums[1] > 0 ? nums[1] : 1 };
        });
      if (!rows.length) throw new ToolError('Enter one SGPA per line', 'MISSING_INPUT');
      const w = weightedGpa(rows);
      return {
        result: `CGPA ${w.cgpa.toFixed(2)}`,
        stats: { CGPA: w.cgpa.toFixed(2), 'Total credits': f(w.credits), 'Percentage (AICTE formula)': `${f(CGPA_SCALES.aicte.toPercent(w.cgpa), 4)}%`, 'Percentage (CBSE × 9.5)': `${f(CGPA_SCALES.cbse.toPercent(w.cgpa), 4)}%` },
        steps: [`CGPA = Σ (SGPA × credits) ÷ Σ credits`, `= ${f(w.points, 6)} ÷ ${f(w.credits)} = ${w.cgpa.toFixed(4)}`],
        table: table(['Semester', 'SGPA', 'Credits', 'Grade points'], rows.map((r, i) => [i + 1, f(r.gpa), f(r.credits), f(r.gpa * r.credits, 6)])),
        chart: { type: 'bar', labels: rows.map((_, i) => `Sem ${i + 1}`), series: [{ name: 'SGPA', values: rows.map((r) => r.gpa) }], format: 'number' },
      };
    }
  ),

  'marks-percentage-calculator': defineProcessor(
    z.object({ subjects: optionalText() }),
    (o) => {
      const lines = o.subjects
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((line, k) => {
          const parts = line.split(',').map((s) => s.trim());
          const nums = parts.slice(-2).map(Number);
          if (parts.length < 2 || nums.some((v) => !Number.isFinite(v) || v < 0)) throw new ToolError(`Line ${k + 1}: write "subject, marks, out of" (out of is optional, default 100)`, 'INVALID_LINE');
          const [marks, max] = parts.length >= 3 ? nums : [nums[1], 100];
          if (marks > max) throw new ToolError(`Line ${k + 1}: marks are more than the maximum`, 'INVALID_LINE');
          return { name: parts.length >= 3 ? parts.slice(0, -2).join(',') : parts[0], marks, max };
        });
      if (!lines.length) throw new ToolError('Enter one subject per line', 'MISSING_INPUT');
      const total = lines.reduce((s, l) => s + l.marks, 0);
      const max = lines.reduce((s, l) => s + l.max, 0);
      const pct = (total * 100) / max;
      const g = cbseGrade(pct);
      return {
        result: `${f(total)} out of ${f(max)} = ${pct.toFixed(2)}%`,
        stats: { Percentage: `${pct.toFixed(2)}%`, 'Total marks': `${f(total)} / ${f(max)}`, Division: division(pct), 'CBSE grade (overall)': g[1], 'Best subject': [...lines].sort((a, b) => b.marks / b.max - a.marks / a.max)[0].name },
        steps: [`Percentage = total marks ÷ maximum marks × 100`, `= ${f(total)} ÷ ${f(max)} × 100 = ${pct.toFixed(2)}%`],
        table: table(['Subject', 'Marks', 'Percentage', 'Grade'], lines.map((l) => [l.name, `${f(l.marks)} / ${f(l.max)}`, `${f((l.marks * 100) / l.max, 4)}%`, cbseGrade((l.marks * 100) / l.max)[1]])),
        chart: { type: 'bar', labels: lines.map((l) => l.name.slice(0, 10)), series: [{ name: '%', values: lines.map((l) => Number(((l.marks * 100) / l.max).toFixed(1))) }], format: 'percent' },
        note: `CBSE grades: ${CBSE_GRADES.slice(0, -1).map(([min, gr]) => `${gr} ${min}+`).join(', ')}. Divisions differ between boards and universities.`,
      };
    }
  ),

  'attendance-calculator': defineProcessor(
    z.object({ attended: n(0, 100000, 'classes attended'), total: n(1, 100000, 'classes held'), required: n(1, 100, 'the required percentage'), remaining: opt(0, 100000) }),
    (o) => {
      if (o.attended > o.total) throw new ToolError('Classes attended cannot be more than classes held', 'INVALID_INPUT');
      const a = attendance(o.attended, o.total, o.required);
      const ok = a.pct >= o.required;
      const projected = o.remaining !== undefined ? ((o.attended + o.remaining) * 100) / (o.total + o.remaining) : undefined;
      const minNeeded = o.remaining !== undefined ? Math.max(0, Math.ceil((o.required * (o.total + o.remaining)) / 100 - o.attended)) : undefined;
      return {
        result: ok ? `${a.pct.toFixed(2)}% - you can miss ${a.canSkip} more class${a.canSkip === 1 ? '' : 'es'}` : `${a.pct.toFixed(2)}% - attend the next ${a.mustAttend} classes to reach ${o.required}%`,
        stats: { 'Current attendance': `${a.pct.toFixed(2)}%`, [ok ? 'Classes you can miss' : 'Classes you must attend in a row']: ok ? String(a.canSkip) : String(a.mustAttend), Status: ok ? `Above ${o.required}%` : `Below ${o.required}%`, ...(minNeeded !== undefined ? { [`Of the ${o.remaining} classes left, attend at least`]: minNeeded > o.remaining! ? `${minNeeded} (not possible)` : String(minNeeded), 'If you attend every remaining class': `${projected!.toFixed(2)}%` } : {}) },
        steps: [`Attendance = ${o.attended} ÷ ${o.total} × 100 = ${a.pct.toFixed(2)}%`, ok ? `Classes you can miss = floor((attended × 100 − required × total) ÷ required) = ${a.canSkip}` : `Classes needed = ceil((required × total − attended × 100) ÷ (100 − required)) = ${a.mustAttend}`],
        chart: { type: 'scale', value: a.pct, min: 0, max: 100, valueLabel: `${a.pct.toFixed(1)}%`, bands: [{ label: 'Short', from: 0, to: o.required, tone: 'bad' }, { label: 'Safe', from: o.required, to: 100, tone: 'good' }] },
        note: 'Most Indian universities and boards require 75% attendance to sit exams; medical leave rules vary.',
      };
    }
  ),

  'final-grade-calculator': defineProcessor(
    z.object({ current: n(0, 200, 'your current grade'), weight: n(1, 100, 'the final exam weight'), target: n(0, 200, 'your target grade') }),
    (o) => {
      const need = finalNeeded(o.current, o.weight, o.target);
      return {
        result: `You need ${need.toFixed(1)}% on the final`,
        stats: { 'Score needed on the final': `${need.toFixed(1)}%`, 'Achievable?': need <= 0 ? 'Already secured' : need <= 100 ? 'Yes' : 'Not without extra credit' },
        steps: [`Final grade = current × (1 − weight) + final × weight`, `Needed = (target − current × (1 − ${o.weight}%)) ÷ ${o.weight}%`, `= (${o.target} − ${f(o.current * (1 - o.weight / 100), 6)}) ÷ ${o.weight / 100} = ${need.toFixed(2)}%`],
        table: table(['Target grade', 'Needed on the final'], [90, 80, 70, 60, 50, 40].map((t) => [`${t}%`, `${Math.max(0, finalNeeded(o.current, o.weight, t)).toFixed(1)}%`])),
      };
    }
  ),

  // ---------- Date & time ----------
  'countdown-calculator': defineProcessor(
    z.object({ target: date('the date'), time: z.string().optional().default(''), from: z.string().optional().default('') }),
    (o) => {
      const from = o.from ? isoToDay(o.from) : todayDay();
      const to = isoToDay(o.target);
      const days = to - from;
      const past = days < 0;
      const abs = Math.abs(days);
      let workdays = 0;
      for (let d = Math.min(from, to) + 1; d <= Math.max(from, to); d++) if (![0, 6].includes(weekday(d))) workdays++;
      const fromDate = dayToDate(from);
      const toDate = dayToDate(to);
      let months = (toDate.getUTCFullYear() - fromDate.getUTCFullYear()) * 12 + toDate.getUTCMonth() - fromDate.getUTCMonth();
      if (toDate.getUTCDate() < fromDate.getUTCDate()) months--;
      const anchor = Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth() + months, fromDate.getUTCDate()) / 86400000;
      const restDays = Math.round(to - anchor);
      let hoursNote = '';
      if (o.time && /^\d{1,2}:\d{2}$/.test(o.time) && !o.from) {
        const [h, m] = o.time.split(':').map(Number);
        const now = new Date();
        const target = new Date(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate(), h, m);
        const ms = target.getTime() - now.getTime();
        const mins = Math.floor(Math.abs(ms) / 60000);
        hoursNote = `${Math.floor(mins / 1440)} days ${Math.floor((mins % 1440) / 60)} hours ${mins % 60} minutes`;
      }
      return {
        result: past ? `${fmtDay(to)} was ${abs} days ago` : days === 0 ? `${fmtDay(to)} is today` : `${abs} days until ${fmtDay(to)}`,
        stats: { [past ? 'Days ago' : 'Days to go']: abs.toLocaleString('en-IN'), ...(hoursNote ? { [past ? 'Exactly' : 'Exact time left']: hoursNote } : {}), 'Weeks and days': `${Math.floor(abs / 7)} weeks ${abs % 7} days`, 'Months and days': past ? '-' : `${months} months ${restDays} days`, 'Working days (Mon-Fri)': workdays.toLocaleString('en-IN'), Hours: (abs * 24).toLocaleString('en-IN'), 'Day of the week': WEEKDAYS[weekday(to)] },
        steps: [`From ${fmtDay(from, true)} to ${fmtDay(to, true)}`, `${abs} days = ${Math.floor(abs / 7)} weeks and ${abs % 7} days`],
      };
    }
  ),

  'leap-year-checker': defineProcessor(
    z.object({ year: n(1, 99999, 'a year') }),
    (o) => {
      const y = Math.round(o.year);
      const leap = isLeap(y);
      const next: number[] = [];
      for (let k = y + 1; next.length < 8; k++) if (isLeap(k)) next.push(k);
      let prev = y - 1;
      while (prev > 0 && !isLeap(prev)) prev--;
      return {
        result: `${y} is ${leap ? '' : 'not '}a leap year`,
        stats: { [`Is ${y} a leap year?`]: leap ? 'Yes' : 'No', 'Days in the year': leap ? '366' : '365', 'Days in February': leap ? '29' : '28', 'Previous leap year': prev > 0 ? String(prev) : 'none', 'Next leap year': String(next[0]) },
        steps: [`Divisible by 4? ${y % 4 === 0 ? 'Yes' : 'No'}`, ...(y % 4 === 0 ? [`Divisible by 100? ${y % 100 === 0 ? 'Yes - so it must also be divisible by 400' : 'No - leap year'}`] : []), ...(y % 100 === 0 ? [`Divisible by 400? ${y % 400 === 0 ? 'Yes - leap year' : 'No - not a leap year'}`] : [])],
        table: table(['Next leap years', '29 February falls on'], next.map((k) => [k, WEEKDAYS[new Date(Date.UTC(k, 1, 29)).getUTCDay()]])),
        note: 'The Gregorian rule: every 4th year is a leap year, except century years, which must be divisible by 400 (so 2000 was a leap year but 1900 and 2100 are not).',
      };
    }
  ),

  'working-days-calculator': defineProcessor(
    z.object({ start: date('the start date'), end: date('the end date'), weekend: z.enum(['sat-sun', 'sun', 'second-fourth-sat', 'fri-sat', 'none']).optional().default('sat-sun'), holidays: optionalText(), includeEnd: bool(true), hoursPerDay: opt(0, 24) }),
    (o) => {
      let [s, e] = [isoToDay(o.start), isoToDay(o.end)];
      if (e < s) [s, e] = [e, s];
      if (e - s > 36600) throw new ToolError('Choose a range of up to 100 years', 'TOO_LONG');
      const holidays = new Set<number>();
      for (const part of o.holidays.split(/[\s,;]+/).filter(Boolean)) {
        const d = isoToDay(part);
        if (Number.isNaN(d)) throw new ToolError(`"${part}" is not a date - use YYYY-MM-DD`, 'INVALID_DATE');
        holidays.add(d);
      }
      const w = workingDays(s, e, o.weekend as WeekendRule, holidays, o.includeEnd);
      const hours = o.hoursPerDay ?? 8;
      return {
        result: `${w.work} working days`,
        stats: { 'Working days': String(w.work), 'Weekend days': String(w.weekends), 'Holidays on working days': String(w.holidayDays), 'Calendar days': String(w.calendar), 'Working hours': `${f(w.work * hours)} (at ${f(hours)} h a day)` },
        steps: [`From ${fmtDay(s, true)} to ${fmtDay(e, true)}${o.includeEnd ? ', including the end date' : ''}: ${w.calendar} days`, `Minus ${w.weekends} weekend days and ${w.holidayDays} holidays = ${w.work}`],
        table: table(['Month', 'Working days'], w.byMonth.map(([k, v]) => [`${MONTHS[Number(k.slice(5)) - 1]} ${k.slice(0, 4)}`, v])),
        chart: { type: 'donut', items: [{ label: 'Working days', value: w.work }, { label: 'Weekends', value: w.weekends }, { label: 'Holidays', value: w.holidayDays }].filter((i) => i.value > 0), format: 'number' },
      };
    }
  ),

  'time-calculator': defineProcessor(
    z.object({ durations: text('durations'), start: z.string().optional().default('') }),
    (o) => {
      const lines = o.durations.split(/\r?\n|,/).map((l) => l.trim()).filter(Boolean);
      const secs = lines.map((l, k) => {
        const v = parseDuration(l);
        if (v === null) throw new ToolError(`Line ${k + 1}: "${l}" - write durations like 1:30, 1:30:15, 2h 15m or 90 (minutes)`, 'INVALID_LINE');
        return v;
      });
      const total = secs.reduce((s, v) => s + v, 0);
      let end = '';
      if (/^\d{1,2}:\d{2}$/.test(o.start)) {
        const [h, m] = o.start.split(':').map(Number);
        const mins = h * 60 + m + Math.round(total / 60);
        const dayShift = Math.floor(mins / 1440);
        const mm = ((mins % 1440) + 1440) % 1440;
        end = `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}${dayShift ? ` (${dayShift > 0 ? '+' : ''}${dayShift} day${Math.abs(dayShift) === 1 ? '' : 's'})` : ''}`;
      }
      return {
        result: `Total ${durationText(total)}`,
        stats: { 'Total (h:mm:ss)': durationText(total), ...(end ? { [`Clock time after ${o.start}`]: end } : {}), 'Decimal hours': f(total / 3600, 6), Minutes: f(total / 60, 8), Seconds: f(total), Days: f(total / 86400, 6) },
        steps: [`Convert each line to seconds and add them up (lines starting with − are subtracted)`, `${secs.length} durations = ${f(total)} seconds = ${durationText(total)}`],
        table: table(['#', 'Entered', 'h:mm:ss', 'Running total'], secs.map((v, i) => [i + 1, lines[i], durationText(v), durationText(secs.slice(0, i + 1).reduce((a, b) => a + b, 0))])),
      };
    }
  ),

  'week-number-calculator': defineProcessor(
    z.object({ date: date('a date') }),
    (o) => {
      const d = isoToDay(o.date);
      const w = isoWeek(d);
      const doy = dayOfYear(d);
      const y = dayToDate(d).getUTCFullYear();
      const daysInYear = isLeap(y) ? 366 : 365;
      return {
        result: `${fmtDay(d)} is in week ${w.week} (${WEEKDAYS[weekday(d)]})`,
        stats: { 'ISO week number': `Week ${w.week}${w.year !== y ? ` of ${w.year}` : ''}`, 'Day of the week': WEEKDAYS[weekday(d)], 'Day of the year': `${doy} of ${daysInYear}`, 'Days left in the year': String(daysInYear - doy), Quarter: `Q${Math.floor(dayToDate(d).getUTCMonth() / 3) + 1}`, 'This week': `${fmtDay(w.monday)} - ${fmtDay(w.sunday)}` },
        steps: ['ISO 8601 weeks start on Monday', `Week 1 is the week with the year's first Thursday`, `The Thursday of this week falls in ${w.year}, week ${w.week}`],
        table: table(['Day', 'Date'], Array.from({ length: 7 }, (_, i) => [WEEKDAYS[(i + 1) % 7], fmtDay(w.monday + i)])),
      };
    }
  ),
};
