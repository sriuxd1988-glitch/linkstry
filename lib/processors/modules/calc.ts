import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, bool, num, optionalText, table } from '../define';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import { emi } from '@/lib/emi';
import { amortize } from '@/lib/finance-math';

/**
 * Calculators: percentages, averages, prices and tax, loans, payment fees, hours, calories and CPM.
 * Pure functions - they run in the browser.
 */

const fmt = (n: number, digits = 2) => n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupees = (n: number) => `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n: number, digits = 2) => `${fmt(n, digits)}%`;
/** The calculator page sends the visitor's currency; without one, amounts are plain numbers */
const currencyField = z.enum(CURRENCY_CODES).optional();
const cash = (c?: Currency) => (n: number) => (c ? formatMoney(n, c) : money(n));
/** Optional number: blank means "not given" */
const optionalNum = () => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number().finite('Enter a valid number').optional());

// ---------- Pure helpers (unit-tested) ----------

export function percentage(mode: string, o: Record<string, number | undefined>): { value: number; sentence: string; formula: string } {
  const need = (...keys: string[]) => {
    for (const k of keys) if (o[k] === undefined) throw new ToolError('Fill in both numbers', 'MISSING_INPUT');
  };
  switch (mode) {
    case 'of': {
      need('percent', 'value');
      const v = (o.percent! / 100) * o.value!;
      return { value: v, sentence: `${fmt(o.percent!, 6)}% of ${fmt(o.value!, 6)} = ${fmt(v, 6)}`, formula: `${fmt(o.percent!, 6)} ÷ 100 × ${fmt(o.value!, 6)}` };
    }
    case 'whatPercent': {
      need('part', 'total');
      if (o.total === 0) throw new ToolError('The total cannot be 0', 'DIVIDE_BY_ZERO');
      const v = (o.part! / o.total!) * 100;
      return { value: v, sentence: `${fmt(o.part!, 6)} is ${fmt(v, 4)}% of ${fmt(o.total!, 6)}`, formula: `${fmt(o.part!, 6)} ÷ ${fmt(o.total!, 6)} × 100` };
    }
    case 'change': {
      need('from', 'to');
      if (o.from === 0) throw new ToolError('The starting value cannot be 0 - a change from 0 has no percentage', 'DIVIDE_BY_ZERO');
      const v = ((o.to! - o.from!) / Math.abs(o.from!)) * 100;
      return {
        value: v,
        sentence: `From ${fmt(o.from!, 6)} to ${fmt(o.to!, 6)} is ${v === 0 ? 'no change' : `a ${fmt(Math.abs(v), 4)}% ${v > 0 ? 'increase' : 'decrease'}`}`,
        formula: `(${fmt(o.to!, 6)} − ${fmt(o.from!, 6)}) ÷ |${fmt(o.from!, 6)}| × 100`,
      };
    }
    case 'increase':
    case 'decrease': {
      need('value', 'percent');
      const sign = mode === 'increase' ? 1 : -1;
      const v = o.value! * (1 + (sign * o.percent!) / 100);
      return {
        value: v,
        sentence: `${fmt(o.value!, 6)} ${mode === 'increase' ? 'increased' : 'decreased'} by ${fmt(o.percent!, 6)}% = ${fmt(v, 6)}`,
        formula: `${fmt(o.value!, 6)} × (1 ${sign > 0 ? '+' : '−'} ${fmt(o.percent!, 6)} ÷ 100)`,
      };
    }
    case 'difference': {
      need('a', 'b');
      const mean = (Math.abs(o.a!) + Math.abs(o.b!)) / 2;
      if (!mean) throw new ToolError('Both values are 0', 'DIVIDE_BY_ZERO');
      const v = (Math.abs(o.a! - o.b!) / mean) * 100;
      return { value: v, sentence: `The percentage difference between ${fmt(o.a!, 6)} and ${fmt(o.b!, 6)} is ${fmt(v, 4)}%`, formula: `|${fmt(o.a!, 6)} − ${fmt(o.b!, 6)}| ÷ ((${fmt(Math.abs(o.a!), 6)} + ${fmt(Math.abs(o.b!), 6)}) ÷ 2) × 100` };
    }
    default:
      throw new ToolError('Choose a calculation', 'INVALID_INPUT');
  }
}

/** All numbers in a text: commas, spaces, semicolons, tabs or new lines between them */
export function parseNumbers(s: string): number[] {
  return (s.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number).filter((n) => Number.isFinite(n));
}

export function describeNumbers(xs: number[]) {
  const n = xs.length;
  const sorted = [...xs].sort((a, b) => a - b);
  const sum = xs.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const counts = new Map<number, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  const top = Math.max(...counts.values());
  const modes = top > 1 ? [...counts].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b) : [];
  const variance = xs.reduce((a, x) => a + (x - mean) ** 2, 0);
  const geometric = xs.every((x) => x > 0) ? Math.exp(xs.reduce((a, x) => a + Math.log(x), 0) / n) : null;
  return {
    n,
    sum,
    mean,
    median,
    modes,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    populationSd: Math.sqrt(variance / n),
    sampleSd: n > 1 ? Math.sqrt(variance / (n - 1)) : null,
    geometric,
  };
}

/** Monthly instalment (EMI) for a loan: P × r × (1 + r)^n ÷ ((1 + r)^n − 1) */
export { emi };

/** Mifflin-St Jeor basal metabolic rate, in kcal per day */
export function bmr(sex: 'male' | 'female', weightKg: number, heightCm: number, age: number): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
}

/** Minutes between two "HH:MM" times; an end before the start is taken as the next day */
export function minutesBetween(start: string, end: string): number {
  const parse = (t: string) => {
    const m = t.trim().match(/^(\d{1,2})(?::|\.|h)?(\d{2})?\s*(am|pm)?$/i);
    if (!m) throw new ToolError(`"${t}" is not a time - use 09:00, 9:30 or 5:15 pm`, 'INVALID_TIME');
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    if (m[3]) {
      if (h < 1 || h > 12) throw new ToolError(`"${t}" is not a valid 12-hour time`, 'INVALID_TIME');
      h = (h % 12) + (m[3].toLowerCase() === 'pm' ? 12 : 0);
    }
    if (h > 24 || min > 59 || (h === 24 && min > 0)) throw new ToolError(`"${t}" is not a valid time`, 'INVALID_TIME');
    return h * 60 + min;
  };
  const diff = parse(end) - parse(start);
  return diff < 0 ? diff + 1440 : diff;
}

const hm = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(Math.round(minutes % 60)).padStart(2, '0')}m`;

// ---------- Payment fees ----------

/** Typical published rates; they change, so every preset can be overridden with Custom */
export const FEE_PRESETS: Record<string, { label: string; percent: number; fixed: number }> = {
  'paypal-us': { label: 'PayPal - US checkout / goods & services', percent: 3.49, fixed: 0.49 },
  'paypal-intl': { label: 'PayPal - international payment (US)', percent: 4.99, fixed: 0.49 },
  'paypal-friends': { label: 'PayPal - friends & family (debit/credit card)', percent: 2.9, fixed: 0.3 },
  'stripe-us': { label: 'Stripe - US cards', percent: 2.9, fixed: 0.3 },
  'stripe-intl': { label: 'Stripe - international cards (US account)', percent: 4.4, fixed: 0.3 },
  'stripe-eu': { label: 'Stripe - standard EEA cards', percent: 1.5, fixed: 0.25 },
};

export function feeFor(amount: number, percent: number, fixed: number) {
  const fee = amount * (percent / 100) + fixed;
  return { fee, net: amount - fee };
}

/** What to charge so that you receive `target` after fees */
export function grossUp(target: number, percent: number, fixed: number) {
  return (target + fixed) / (1 - percent / 100);
}

// ---------- Running pace ----------

/** "5:30", "1:05:30" or "5.5" (minutes) to seconds */
export function parseClock(s: string): number {
  const t = s.trim();
  if (/^\d+(\.\d+)?$/.test(t)) return Number(t) * 60;
  const m = t.match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!m) throw new ToolError(`"${s}" is not a time - write it like 5:30 (min:sec) or 1:45:00 (h:min:sec)`, 'INVALID_TIME');
  const [h, min, sec] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
  if (sec >= 60 || (m[1] && min >= 60)) throw new ToolError(`"${s}" has more than 59 minutes or seconds`, 'INVALID_TIME');
  return h * 3600 + min * 60 + sec;
}

export function formatClock(totalSeconds: number): string {
  const t = Math.round(totalSeconds);
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

const RACES: [string, number][] = [
  ['1 km', 1000],
  ['1 mile', 1609.344],
  ['5K', 5000],
  ['10K', 10000],
  ['15K', 15000],
  ['Half marathon', 21097.5],
  ['Marathon', 42195],
];

// ---------- Roman numerals ----------

const ROMAN: [number, string][] = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

/** 1994 -> MCMXCIV; 4,000 and above use an overline (×1,000) on the thousands part */
export function toRoman(n: number): { roman: string; parts: string[] } {
  if (!Number.isInteger(n) || n < 1 || n > 3_999_999) throw new ToolError('Roman numerals cover whole numbers from 1 to 3,999,999 (there is no zero)', 'OUT_OF_RANGE');
  const parts: string[] = [];
  let roman = '';
  if (n >= 4000) {
    const thousands = toRoman(Math.floor(n / 1000)).roman;
    const over = Array.from(thousands, (c) => `${c}̅`).join('');
    roman += over;
    parts.push(`${over} (${Math.floor(n / 1000).toLocaleString('en-US')} × 1,000)`);
    n %= 1000;
  }
  for (const [value, sym] of ROMAN) {
    while (n >= value) {
      roman += sym;
      parts.push(`${sym} (${value})`);
      n -= value;
    }
  }
  return { roman, parts };
}

/** MCMXCIV -> 1994. Non-standard forms such as IIII are read, and flagged */
export function fromRoman(input: string): { value: number; standard: boolean } {
  const s = input.trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(s)) throw new ToolError(`"${input.trim()}" contains characters that are not Roman numerals (I, V, X, L, C, D, M)`, 'INVALID_ROMAN');
  const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let total = 0;
  for (let i = 0; i < s.length; i++) {
    const cur = v[s[i]];
    const next = v[s[i + 1]] ?? 0;
    total += cur < next ? -cur : cur;
  }
  if (total < 1) throw new ToolError(`"${input.trim()}" is not a valid Roman numeral`, 'INVALID_ROMAN');
  return { value: total, standard: total <= 3999 && toRoman(total).roman === s };
}

// ---------- Numbers to words ----------

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = ['', 'thousand', 'million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion'];

function underThousand(n: number, and: boolean): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (h) parts.push(`${ONES[h]} hundred`);
  if (rest) {
    const words = rest < 20 ? ONES[rest] : `${TENS[Math.floor(rest / 10)]}${rest % 10 ? `-${ONES[rest % 10]}` : ''}`;
    parts.push(h && and ? `and ${words}` : words);
  }
  return parts.join(' ');
}

/** Whole number (as BigInt) in words: international (millions) or Indian (lakhs, crores) grouping */
export function integerToWords(n: bigint, system: 'international' | 'indian', and: boolean): string {
  if (n === 0n) return 'zero';
  if (n < 0n) return `minus ${integerToWords(-n, system, and)}`;
  if (system === 'indian') {
    const parts: string[] = [];
    const crore = n / 10_000_000n;
    let rest = n % 10_000_000n;
    if (crore) parts.push(`${integerToWords(crore, 'indian', and)} crore`);
    const lakh = rest / 100_000n;
    rest %= 100_000n;
    if (lakh) parts.push(`${underThousand(Number(lakh), and)} lakh`);
    const thousand = rest / 1000n;
    rest %= 1000n;
    if (thousand) parts.push(`${underThousand(Number(thousand), and)} thousand`);
    if (rest) parts.push(rest < 100n && parts.length && and ? `and ${underThousand(Number(rest), false)}` : underThousand(Number(rest), and));
    return parts.join(' ');
  }
  const groups: number[] = [];
  let x = n;
  while (x > 0n) {
    groups.push(Number(x % 1000n));
    x /= 1000n;
  }
  if (groups.length > SCALES.length) throw new ToolError('That number is too large to write in words (up to 10^36)', 'TOO_LARGE');
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (!groups[i]) continue;
    // British style: "one thousand and five"
    const words = i === 0 && groups[i] < 100 && parts.length && and ? `and ${underThousand(groups[i], false)}` : underThousand(groups[i], and);
    parts.push(SCALES[i] ? `${words} ${SCALES[i]}` : words);
  }
  return parts.join(' ');
}

const ORDINAL_IRREGULAR: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

export function toOrdinal(words: string): string {
  return words.replace(/(\w+)$/, (w) => ORDINAL_IRREGULAR[w] ?? (w.endsWith('y') ? `${w.slice(0, -1)}ieth` : `${w}th`));
}

const WORD_VALUES: Record<string, number> = Object.fromEntries([
  ...ONES.map((w, i) => [w, i]),
  ...TENS.map((w, i) => [w, i * 10]).filter(([w]) => w),
  ['oh', 0],
  ['a', 1],
]);
const MULTIPLIERS: Record<string, bigint> = {
  hundred: 100n,
  thousand: 1000n,
  lakh: 100_000n,
  lac: 100_000n,
  crore: 10_000_000n,
  ...Object.fromEntries(SCALES.slice(2).map((w, i) => [w, 1000n ** BigInt(i + 2)])),
};

/** "two hundred and five thousand" -> 205000; also handles lakh/crore, "minus" and "point" */
export function wordsToNumber(input: string): string {
  let words = input
    .toLowerCase()
    .replace(/[,]/g, ' ')
    .replace(/-/g, ' ')
    .split(/\s+/)
    .filter((w) => w && w !== 'and');
  if (!words.length) throw new ToolError('Type a number in words, e.g. "two thousand and twenty-five"', 'MISSING_INPUT');
  let negative = false;
  if (words[0] === 'minus' || words[0] === 'negative') {
    negative = true;
    words = words.slice(1);
  }
  const point = words.indexOf('point');
  const decimals = point >= 0 ? words.slice(point + 1) : [];
  if (point >= 0) words = words.slice(0, point);

  let total = 0n;
  let current = 0n;
  for (const w of words) {
    if (w in WORD_VALUES) current += BigInt(WORD_VALUES[w]);
    else if (w === 'hundred') current = (current || 1n) * 100n;
    else if (w in MULTIPLIERS) {
      const m = MULTIPLIERS[w];
      // "five million" multiplies what came just before it; "one lakh crore" multiplies the whole total so far
      if (current === 0n && total > 0n && total < m) total *= m;
      else total += (current || 1n) * m;
      current = 0n;
    } else throw new ToolError(`"${w}" is not a number word I know`, 'UNKNOWN_WORD');
  }
  total += current;
  let out = total.toString();
  if (decimals.length) {
    const digits = decimals.map((d) => {
      if (!(d in WORD_VALUES) || WORD_VALUES[d] > 9) throw new ToolError(`After "point", say each digit separately ("point two five"), not "${d}"`, 'INVALID_INPUT');
      return WORD_VALUES[d];
    });
    out += `.${digits.join('')}`;
  }
  return negative && out !== '0' ? `-${out}` : out;
}

export const CURRENCIES: Record<string, { major: [string, string]; minor: [string, string]; system?: 'indian' }> = {
  USD: { major: ['dollar', 'dollars'], minor: ['cent', 'cents'] },
  EUR: { major: ['euro', 'euros'], minor: ['cent', 'cents'] },
  GBP: { major: ['pound', 'pounds'], minor: ['penny', 'pence'] },
  INR: { major: ['rupee', 'rupees'], minor: ['paisa', 'paise'], system: 'indian' },
  AUD: { major: ['dollar', 'dollars'], minor: ['cent', 'cents'] },
  CAD: { major: ['dollar', 'dollars'], minor: ['cent', 'cents'] },
};

// ---------- Processors ----------

export const processors: ProcessorMap = {
  'pace-converter': defineProcessor(
    z.object({
      mode: z.enum(['convert', 'race']).optional().default('convert'),
      value: z.string().optional().default(''),
      unit: z.enum(['min/km', 'min/mile', 'km/h', 'mph']).optional().default('min/km'),
      distance: z.enum(['5000', '10000', '21097.5', '42195', 'custom']).optional().default('10000'),
      customKm: optionalNum(),
      time: z.string().optional().default(''),
    }),
    (o) => {
      // Everything goes through metres per second
      let ms: number;
      if (o.mode === 'race') {
        const metres = o.distance === 'custom' ? (o.customKm ?? 0) * 1000 : Number(o.distance);
        if (!metres) throw new ToolError('Enter the distance in km', 'MISSING_INPUT');
        if (!o.time) throw new ToolError('Enter your finish time, e.g. 52:30 or 1:58:00', 'MISSING_INPUT');
        ms = metres / parseClock(o.time);
      } else {
        if (!o.value) throw new ToolError('Enter a pace like 5:30 or a speed like 11', 'MISSING_INPUT');
        if (o.unit === 'km/h' || o.unit === 'mph') {
          const v = Number(o.value);
          if (!(v > 0)) throw new ToolError('Enter a speed above 0', 'INVALID_INPUT');
          ms = (v * (o.unit === 'km/h' ? 1000 : 1609.344)) / 3600;
        } else {
          const secs = parseClock(o.value);
          if (!secs) throw new ToolError('Enter a pace above 0', 'INVALID_INPUT');
          ms = (o.unit === 'min/km' ? 1000 : 1609.344) / secs;
        }
      }
      if (!Number.isFinite(ms) || ms <= 0) throw new ToolError('Enter a time above 0', 'INVALID_INPUT');
      const perKm = formatClock(1000 / ms);
      return {
        result: `${perKm} min/km`,
        stats: {
          'Pace per km': `${perKm} min/km`,
          'Pace per mile': `${formatClock(1609.344 / ms)} min/mile`,
          Speed: `${fmt(ms * 3.6, 2)} km/h`,
          'Speed (mph)': `${fmt((ms * 3600) / 1609.344, 2)} mph`,
        },
        table: table(['Distance', 'Finish time at this pace'], RACES.map(([label, m]) => [label, formatClock(m / ms)])),
      };
    }
  ),

  'roman-numeral-converter': defineProcessor(z.object({ text: optionalText() }), ({ text }) => {
    const lines = text.split(/\r?\n/).map((l) => l.trim().replace(/[,\s](?=\d{3}\b)/g, '')).filter(Boolean);
    if (!lines.length) throw new ToolError('Enter a number (like 2025) or a Roman numeral (like MMXXV)', 'MISSING_INPUT');
    if (lines.length > 500) throw new ToolError('At most 500 lines at a time', 'TOO_MANY');
    const rows = lines.map((line) => {
      if (/^\d+$/.test(line)) {
        const { roman, parts } = toRoman(Number(line));
        return [line, roman, parts.join(' + ')];
      }
      const { value, standard } = fromRoman(line);
      return [line.toUpperCase(), value.toLocaleString('en-US'), standard ? toRoman(value).parts.join(' + ') : `Non-standard form - usually written ${value <= 3999999 ? toRoman(value).roman : '(too large)'}`];
    });
    return {
      result: rows.map((r) => r[1]).join('\n'),
      table: table(['Input', 'Converted', 'How it adds up'], rows),
      ...(rows.length === 1 ? { stats: { Result: String(rows[0][1]) } } : {}),
    };
  }),

  'number-to-words': defineProcessor(
    z.object({
      text: optionalText(),
      direction: z.enum(['toWords', 'toNumber']).optional().default('toWords'),
      system: z.enum(['international', 'indian']).optional().default('international'),
      style: z.enum(['us', 'uk']).optional().default('us'),
      currency: z.enum(['none', ...(Object.keys(CURRENCIES) as [string, ...string[]])]).optional().default('none'),
      ordinal: bool(false),
      letterCase: z.enum(['lower', 'sentence', 'title', 'upper']).optional().default('sentence'),
    }),
    (o) => {
      const input = o.text.trim();
      if (!input) throw new ToolError(o.direction === 'toWords' ? 'Enter a number, e.g. 1234.56' : 'Enter a number in words', 'MISSING_INPUT');
      if (o.direction === 'toNumber') {
        const n = wordsToNumber(input);
        const [int, dec] = n.split('.');
        return { result: n, stats: { Number: `${BigInt(int).toLocaleString('en-US')}${dec ? `.${dec}` : ''}`, 'Indian grouping': `${BigInt(int).toLocaleString('en-IN')}${dec ? `.${dec}` : ''}` } };
      }
      const clean = input.replace(/[,_\s]/g, '').replace(/^\+/, '');
      if (!/^-?\d+(\.\d+)?$/.test(clean)) throw new ToolError('Enter digits only, e.g. 1234 or 1,234.56', 'INVALID_NUMBER');
      const negative = clean.startsWith('-');
      const [intPart, decPart = ''] = clean.replace('-', '').split('.');
      const and = o.style === 'uk';
      let words: string;
      if (o.currency !== 'none') {
        const c = CURRENCIES[o.currency];
        const cents = Math.round(Number(`0.${decPart || '0'}`) * 100);
        // 99.999 rounds up to the next whole unit
        const whole = BigInt(intPart) + (cents === 100 ? 1n : 0n);
        const minor = cents === 100 ? 0 : cents;
        const sys = o.system === 'indian' || c.system === 'indian' ? 'indian' : 'international';
        words = `${integerToWords(whole, sys, and)} ${whole === 1n ? c.major[0] : c.major[1]}`;
        if (minor) words += ` and ${integerToWords(BigInt(minor), sys, false)} ${minor === 1 ? c.minor[0] : c.minor[1]}`;
        words += ' only';
      } else {
        words = integerToWords(BigInt(intPart), o.system, and);
        if (o.ordinal && !decPart) words = toOrdinal(words);
        if (decPart) words += ` point ${Array.from(decPart, (d) => ONES[Number(d)]).join(' ')}`;
      }
      if (negative) words = `minus ${words}`;
      const cased =
        o.letterCase === 'upper' ? words.toUpperCase() : o.letterCase === 'title' ? words.replace(/\b[a-z]/g, (ch) => ch.toUpperCase()) : o.letterCase === 'sentence' ? words[0].toUpperCase() + words.slice(1) : words;
      return {
        result: cased,
        stats: {
          Number: `${negative ? '-' : ''}${BigInt(intPart).toLocaleString(o.system === 'indian' ? 'en-IN' : 'en-US')}${decPart ? `.${decPart}` : ''}`,
          Words: cased.split(/\s+/).length,
        },
      };
    }
  ),

  'percentage-calculator': defineProcessor(
    z.object({
      mode: z.enum(['of', 'whatPercent', 'change', 'increase', 'decrease', 'difference']).optional().default('of'),
      percent: optionalNum(),
      value: optionalNum(),
      part: optionalNum(),
      total: optionalNum(),
      from: optionalNum(),
      to: optionalNum(),
      a: optionalNum(),
      b: optionalNum(),
    }),
    ({ mode, ...o }) => {
      const r = percentage(mode, o);
      const isPercent = ['whatPercent', 'change', 'difference'].includes(mode);
      return {
        result: r.sentence,
        stats: { Answer: isPercent ? pct(r.value, 4) : fmt(r.value, 6), Formula: r.formula },
        steps: [`Formula: ${r.formula}`, r.sentence],
      };
    }
  ),

  'average-calculator': defineProcessor(
    z.object({ text: optionalText(), weighted: bool(false) }),
    ({ text, weighted }) => {
      if (weighted) {
        const pairs = text
          .split(/\r?\n/)
          .map((l) => parseNumbers(l))
          .filter((p) => p.length);
        if (!pairs.length) throw new ToolError('Enter one value and its weight per line, e.g. "85, 3"', 'MISSING_INPUT');
        const bad = pairs.findIndex((p) => p.length !== 2);
        if (bad >= 0) throw new ToolError(`Line ${bad + 1} needs exactly two numbers: a value and its weight`, 'INVALID_INPUT');
        const totalWeight = pairs.reduce((a, [, w]) => a + w, 0);
        if (!totalWeight) throw new ToolError('The weights add up to 0', 'INVALID_INPUT');
        const avg = pairs.reduce((a, [v, w]) => a + v * w, 0) / totalWeight;
        const plain = pairs.reduce((a, [v]) => a + v, 0) / pairs.length;
        return {
          result: `Weighted average: ${fmt(avg, 6)}`,
          stats: { 'Weighted average': fmt(avg, 4), 'Total weight': fmt(totalWeight, 4), Values: pairs.length, 'Unweighted average': fmt(plain, 4) },
          table: table(['Value', 'Weight', 'Value × weight', 'Share of total'], pairs.map(([v, w]) => [fmt(v, 6), fmt(w, 6), fmt(v * w, 6), pct((w / totalWeight) * 100, 1)])),
        };
      }
      const xs = parseNumbers(text);
      if (!xs.length) throw new ToolError('Enter some numbers, separated by commas, spaces or new lines', 'MISSING_INPUT');
      if (xs.length > 100000) throw new ToolError('At most 100,000 numbers at a time', 'TOO_MANY');
      const d = describeNumbers(xs);
      return {
        result: `Average (mean): ${fmt(d.mean, 6)}`,
        steps: [
          `Add the ${d.n.toLocaleString('en-US')} numbers: sum = ${fmt(d.sum, 6)}`,
          `Divide by how many there are: ${fmt(d.sum, 6)} ÷ ${d.n.toLocaleString('en-US')} = ${fmt(d.mean, 6)}`,
          `Sort them and take the middle value for the median: ${fmt(d.median, 6)}`,
        ],
        ...(xs.length <= 40 ? { chart: { type: 'bar' as const, labels: xs.map((_, i) => String(i + 1)), series: [{ name: 'Value', values: xs }], format: 'number' as const, xTitle: 'Value number' } } : {}),
        stats: {
          'Mean (average)': fmt(d.mean, 4),
          Median: fmt(d.median, 4),
          Mode: d.modes.length ? (d.modes.length > 5 ? `${d.modes.length} values tie` : d.modes.map((m) => fmt(m, 6)).join(', ')) : 'None (all different)',
          Count: d.n.toLocaleString('en-US'),
          Sum: fmt(d.sum, 6),
          Range: fmt(d.range, 6),
          Minimum: fmt(d.min, 6),
          Maximum: fmt(d.max, 6),
          'Standard deviation (sample)': d.sampleSd === null ? '—' : fmt(d.sampleSd, 4),
          'Standard deviation (population)': fmt(d.populationSd, 4),
          ...(d.geometric !== null ? { 'Geometric mean': fmt(d.geometric, 4) } : {}),
        },
      };
    }
  ),

  'discount-calculator': defineProcessor(
    z.object({
      mode: z.enum(['price', 'original', 'percent']).optional().default('price'),
      price: optionalNum(),
      discount: optionalNum(),
      extraDiscount: optionalNum(),
      salePrice: optionalNum(),
      tax: optionalNum(),
      quantity: z.coerce.number().int().min(1).max(1_000_000).optional().default(1),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      if (o.mode === 'original') {
        if (o.salePrice === undefined || o.discount === undefined) throw new ToolError('Enter the sale price and the discount %', 'MISSING_INPUT');
        if (o.discount >= 100) throw new ToolError('The discount must be under 100%', 'INVALID_INPUT');
        const original = o.salePrice / (1 - o.discount / 100);
        return {
          result: `Original price: ${money(original)}`,
          steps: [`Original price = sale price ÷ (1 − discount ÷ 100)`, `${money(o.salePrice)} ÷ (1 − ${fmt(o.discount)} ÷ 100) = ${money(original)}`],
          chart: { type: 'donut', items: [{ label: 'You pay', value: o.salePrice }, { label: 'You save', value: original - o.salePrice }], format: 'money' },
          stats: { 'Original price': money(original), 'Sale price': money(o.salePrice), 'You save': money(original - o.salePrice), Discount: pct(o.discount) },
        };
      }
      if (o.mode === 'percent') {
        if (o.price === undefined || o.salePrice === undefined) throw new ToolError('Enter the original and the sale price', 'MISSING_INPUT');
        if (!o.price) throw new ToolError('The original price cannot be 0', 'INVALID_INPUT');
        const off = ((o.price - o.salePrice) / o.price) * 100;
        return {
          result: `Discount: ${pct(off)}`,
          steps: [`Discount % = (original − sale price) ÷ original × 100`, `(${money(o.price)} − ${money(o.salePrice)}) ÷ ${money(o.price)} × 100 = ${pct(off)}`],
          chart: { type: 'donut', items: [{ label: 'You pay', value: o.salePrice }, { label: 'You save', value: o.price - o.salePrice }], format: 'money' },
          stats: { Discount: pct(off), 'You save': money(o.price - o.salePrice), 'Original price': money(o.price), 'Sale price': money(o.salePrice) },
        };
      }
      if (o.price === undefined || o.discount === undefined) throw new ToolError('Enter the price and the discount %', 'MISSING_INPUT');
      if (o.discount < 0 || o.discount > 100 || (o.extraDiscount ?? 0) < 0 || (o.extraDiscount ?? 0) > 100) throw new ToolError('Discounts must be between 0% and 100%', 'INVALID_INPUT');
      // A second discount applies to the already-reduced price
      const afterFirst = o.price * (1 - o.discount / 100);
      const unit = afterFirst * (1 - (o.extraDiscount ?? 0) / 100);
      const subtotal = unit * o.quantity;
      const taxAmount = subtotal * ((o.tax ?? 0) / 100);
      const effective = o.price ? (1 - unit / o.price) * 100 : 0;
      return {
        result: `Price after discount: ${money(subtotal + taxAmount)}`,
        steps: [
          `Price after ${fmt(o.discount)}% off: ${money(o.price)} × (1 − ${fmt(o.discount)} ÷ 100) = ${money(afterFirst)}`,
          ...(o.extraDiscount ? [`Extra ${fmt(o.extraDiscount)}% off the reduced price: ${money(afterFirst)} × (1 − ${fmt(o.extraDiscount)} ÷ 100) = ${money(unit)}`] : []),
          ...(o.quantity > 1 ? [`For ${o.quantity} items: ${money(unit)} × ${o.quantity} = ${money(subtotal)}`] : []),
          ...(o.tax ? [`Add ${fmt(o.tax)}% tax: ${money(subtotal)} + ${money(taxAmount)} = ${money(subtotal + taxAmount)}`] : []),
        ],
        chart: { type: 'donut', items: [{ label: 'You pay', value: subtotal }, { label: 'You save', value: (o.price - unit) * o.quantity }, ...(taxAmount ? [{ label: 'Tax', value: taxAmount }] : [])], format: 'money' },
        ...(o.extraDiscount
          ? { note: `The second discount applies to the already-reduced price, so ${fmt(o.discount)}% + ${fmt(o.extraDiscount)}% off is ${fmt(effective)}% off in total - not ${fmt(o.discount + o.extraDiscount)}%.` }
          : {}),
        stats: {
          'Final price': money(subtotal + taxAmount),
          'You save': money((o.price - unit) * o.quantity),
          ...(o.extraDiscount ? { 'Total discount': pct(effective) } : { Discount: pct(o.discount) }),
          ...(o.quantity > 1 ? { 'Price per item': money(unit), Quantity: o.quantity } : {}),
          ...(o.tax ? { 'Before tax': money(subtotal), [`Tax (${fmt(o.tax)}%)`]: money(taxAmount) } : {}),
        },
      };
    }
  ),

  'sales-tax-calculator': defineProcessor(
    z.object({
      mode: z.enum(['add', 'remove', 'rate']).optional().default('add'),
      amount: optionalNum(),
      rate: optionalNum(),
      gross: optionalNum(),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      if (o.mode === 'rate') {
        if (o.amount === undefined || o.gross === undefined) throw new ToolError('Enter the price before tax and the total with tax', 'MISSING_INPUT');
        if (!o.amount) throw new ToolError('The price before tax cannot be 0', 'INVALID_INPUT');
        const rate = ((o.gross - o.amount) / o.amount) * 100;
        return {
          result: `Tax rate: ${pct(rate, 3)}`,
          stats: { 'Tax rate': pct(rate, 3), 'Tax paid': money(o.gross - o.amount), 'Before tax': money(o.amount), 'Total with tax': money(o.gross) },
          steps: [`Tax rate = (total − price) ÷ price × 100`, `(${money(o.gross)} − ${money(o.amount)}) ÷ ${money(o.amount)} × 100 = ${pct(rate, 3)}`],
          chart: { type: 'donut', items: [{ label: 'Price', value: o.amount }, { label: 'Tax', value: o.gross - o.amount }], format: 'money' },
        };
      }
      if (o.amount === undefined || o.rate === undefined) throw new ToolError('Enter an amount and a tax rate', 'MISSING_INPUT');
      if (o.rate < 0 || o.rate > 100) throw new ToolError('Enter a tax rate between 0% and 100%', 'INVALID_INPUT');
      const net = o.mode === 'add' ? o.amount : o.amount / (1 + o.rate / 100);
      const tax = net * (o.rate / 100);
      const taxLabel = `Tax (${fmt(o.rate, 4)}%)`;
      return {
        result: o.mode === 'add' ? `Total with tax: ${money(net + tax)}` : `Price before tax: ${money(net)}`,
        // The answer you asked for comes first
        stats:
          o.mode === 'add'
            ? { 'Total with tax': money(net + tax), 'Before tax': money(net), [taxLabel]: money(tax) }
            : { 'Before tax': money(net), [taxLabel]: money(tax), 'Total with tax': money(net + tax) },
        steps:
          o.mode === 'add'
            ? [`Tax = price × rate ÷ 100 = ${money(o.amount)} × ${fmt(o.rate, 4)} ÷ 100 = ${money(tax)}`, `Total = ${money(net)} + ${money(tax)} = ${money(net + tax)}`]
            : [`Price before tax = total ÷ (1 + rate ÷ 100) = ${money(o.amount)} ÷ ${fmt(1 + o.rate / 100, 6)} = ${money(net)}`, `Tax = ${money(o.amount)} − ${money(net)} = ${money(tax)}`],
        chart: { type: 'donut', items: [{ label: 'Price', value: net }, { label: 'Tax', value: tax }], format: 'money' },
      };
    }
  ),

  'gst-calculator': defineProcessor(
    z.object({
      mode: z.enum(['add', 'remove']).optional().default('add'),
      amount: num(),
      rate: z.enum(['0', '0.25', '3', '5', '12', '18', '28', '40', 'custom']).optional().default('18'),
      customRate: optionalNum(),
      supply: z.enum(['intra', 'inter', 'none']).optional().default('intra'),
    }),
    (o) => {
      const rate = o.rate === 'custom' ? o.customRate : Number(o.rate);
      if (rate === undefined || rate < 0 || rate > 100) throw new ToolError('Enter a GST rate between 0% and 100%', 'INVALID_INPUT');
      if (o.amount < 0) throw new ToolError('Enter a positive amount', 'INVALID_INPUT');
      const base = o.mode === 'add' ? o.amount : o.amount / (1 + rate / 100);
      const gst = base * (rate / 100);
      const half = gst / 2;
      // Outside India, show plain amounts rather than rupees
      const inr = o.supply === 'none' ? money : rupees;
      const total = { 'Total including GST': inr(base + gst) };
      return {
        result: o.mode === 'add' ? `Total including GST: ${inr(base + gst)}` : `Amount before GST: ${inr(base)}`,
        steps:
          o.mode === 'add'
            ? [`GST = amount × rate ÷ 100 = ${inr(o.amount)} × ${fmt(rate, 3)} ÷ 100 = ${inr(gst)}`, `Total = ${inr(base)} + ${inr(gst)} = ${inr(base + gst)}`, ...(o.supply === 'intra' ? [`Split equally: CGST ${inr(half)} + SGST ${inr(half)}`] : [])]
            : [`Taxable value = amount ÷ (1 + rate ÷ 100) = ${inr(o.amount)} ÷ ${fmt(1 + rate / 100, 6)} = ${inr(base)}`, `GST = ${inr(o.amount)} − ${inr(base)} = ${inr(gst)}`],
        chart: { type: 'donut', items: [{ label: 'Taxable value', value: base }, { label: 'GST', value: gst }], format: 'money' },
        stats: {
          ...(o.mode === 'add' ? total : {}),
          'Taxable value': inr(base),
          [`GST (${fmt(rate, 3)}%)`]: inr(gst),
          ...(o.supply === 'intra'
            ? { [`CGST (${fmt(rate / 2, 3)}%)`]: inr(half), [`SGST/UTGST (${fmt(rate / 2, 3)}%)`]: inr(half) }
            : o.supply === 'inter'
              ? { [`IGST (${fmt(rate, 3)}%)`]: inr(gst) }
              : {}),
          ...(o.mode === 'remove' ? total : {}),
        },
      };
    }
  ),

  'loan-emi-calculator': defineProcessor(
    z.object({
      principal: num(),
      rate: num(),
      tenure: num(),
      tenureUnit: z.enum(['years', 'months']).optional().default('years'),
      schedule: z.enum(['yearly', 'monthly']).optional().default('yearly'),
      currency: currencyField,
      // "More options": first EMI date and prepayments (used only while their tick box is on)
      more: bool(false),
      startDate: z.string().optional().default(''),
      extraMonthly: optionalNum(),
      extraYearly: optionalNum(),
      oneTime: optionalNum(),
      oneTimeMonth: optionalNum(),
      // Home loans: the other costs of owning the home
      costs: bool(false),
      propertyTax: optionalNum(),
      insurance: optionalNum(),
      maintenance: optionalNum(),
    }),
    (input) => {
      // Hidden fields keep their values; ignore them unless their section is switched on
      const o = {
        ...input,
        ...(input.more ? {} : { startDate: '', extraMonthly: undefined, extraYearly: undefined, oneTime: undefined }),
        ...(input.costs ? {} : { propertyTax: undefined, insurance: undefined, maintenance: undefined }),
      };
      const money = cash(o.currency);
      if (o.principal <= 0) throw new ToolError('Enter a loan amount above 0', 'INVALID_INPUT');
      if (o.rate < 0 || o.rate > 100) throw new ToolError('Enter an interest rate between 0% and 100% a year', 'INVALID_INPUT');
      const months = Math.round(o.tenureUnit === 'years' ? o.tenure * 12 : o.tenure);
      if (months < 1 || months > 600) throw new ToolError('The loan term must be between 1 month and 50 years', 'INVALID_INPUT');
      for (const v of [o.extraMonthly, o.extraYearly, o.oneTime, o.propertyTax, o.insurance, o.maintenance]) if (v !== undefined && v < 0) throw new ToolError('Amounts cannot be negative', 'INVALID_INPUT');
      const oneTimeMonth = Math.round(o.oneTimeMonth ?? 12);
      if (o.oneTime && (oneTimeMonth < 1 || oneTimeMonth > months)) throw new ToolError(`Make the one-time prepayment with an EMI between 1 and ${months}`, 'INVALID_INPUT');

      const plain = amortize({ principal: o.principal, annualPct: o.rate, months });
      const hasExtras = Boolean(o.extraMonthly || o.extraYearly || o.oneTime);
      const plan = hasExtras ? amortize({ principal: o.principal, annualPct: o.rate, months, extraMonthly: o.extraMonthly, extraYearly: o.extraYearly, oneTime: o.oneTime, oneTimeMonth }) : plain;
      const payment = plain.payment;

      // Calendar dates from the first EMI date, if given
      const start = /^\d{4}-\d{2}-\d{2}$/.test(o.startDate) ? new Date(`${o.startDate}T00:00:00Z`) : null;
      const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const dateOf = (m: number) => {
        const d = new Date(Date.UTC(start!.getUTCFullYear(), start!.getUTCMonth() + m - 1, 1));
        return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
      };

      const rows: (string | number)[][] = [];
      const balanceByYear: number[] = [o.principal];
      let yp = 0;
      let yi = 0;
      let ye = 0;
      for (const row of plan.rows) {
        yp += row.principal;
        yi += row.interest;
        ye += row.extra;
        const extraCell = hasExtras ? [money(o.schedule === 'monthly' ? row.extra : ye)] : [];
        if (o.schedule === 'monthly') rows.push([row.month, ...(start ? [dateOf(row.month)] : []), money(row.principal), money(row.interest), ...extraCell, money(row.balance)]);
        if (row.month % 12 === 0 || row.month === plan.months) {
          if (o.schedule === 'yearly') rows.push([Math.ceil(row.month / 12), ...(start ? [dateOf(row.month)] : []), money(yp), money(yi), ...extraCell, money(row.balance)]);
          balanceByYear.push(row.balance);
          yp = 0;
          yi = 0;
          ye = 0;
        }
      }
      // The balance without prepayments, year by year, for comparison
      const plainByYear = [o.principal, ...plain.rows.filter((r) => r.month % 12 === 0 || r.month === months).map((r) => r.balance)];

      const interest = plan.totalInterest;
      const totalPaid = o.principal + interest;
      const saved = plain.totalInterest - plan.totalInterest;
      const monthsSaved = months - plan.months;
      const yearsMonths = (m: number) => [Math.floor(m / 12) && `${Math.floor(m / 12)} year${Math.floor(m / 12) === 1 ? '' : 's'}`, m % 12 && `${m % 12} month${m % 12 === 1 ? '' : 's'}`].filter(Boolean).join(' ') || '0 months';
      const costs = (o.propertyTax ?? 0) / 12 + (o.insurance ?? 0) / 12 + (o.maintenance ?? 0);
      const r = o.rate / 12 / 100;

      return {
        result: `Monthly payment (EMI): ${money(payment)}`,
        steps: [
          `Monthly rate r = ${fmt(o.rate, 4)}% ÷ 12 ÷ 100 = ${r.toFixed(6)}`,
          `Number of payments n = ${months}`,
          r ? `EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1) = ${money(o.principal)} × ${r.toFixed(6)} × ${((1 + r) ** months).toFixed(4)} ÷ ${((1 + r) ** months - 1).toFixed(4)} = ${money(payment)}` : `With 0% interest, EMI = ${money(o.principal)} ÷ ${months} = ${money(payment)}`,
          `Total paid = ${money(payment)} × ${months} = ${money(payment * months)}; interest = ${money(payment * months)} − ${money(o.principal)} = ${money(plain.totalInterest)}`,
          ...(hasExtras ? [`With prepayments the loan is cleared in ${plan.months} payments instead of ${months}, and interest falls to ${money(interest)} - saving ${money(saved)}`] : []),
          ...(costs ? [`Monthly outgo = EMI ${money(payment)} + property tax ${money((o.propertyTax ?? 0) / 12)} + insurance ${money((o.insurance ?? 0) / 12)} + maintenance ${money(o.maintenance ?? 0)} = ${money(payment + costs)}`] : []),
        ],
        chart: {
          type: 'donut',
          title: costs ? 'Monthly outgo' : 'Principal and interest',
          items: costs
            ? [{ label: 'Principal and interest', value: payment }, { label: 'Property tax', value: (o.propertyTax ?? 0) / 12 }, { label: 'Insurance', value: (o.insurance ?? 0) / 12 }, { label: 'Maintenance', value: o.maintenance ?? 0 }].filter((i) => i.value > 0)
            : [{ label: 'Principal', value: o.principal }, { label: 'Interest', value: interest }],
          format: 'money',
        },
        moreCharts: [
          {
            type: 'line',
            title: 'Loan balance by year',
            labels: plainByYear.map((_, i) => String(i)),
            series: hasExtras ? [{ name: 'With prepayments', values: plainByYear.map((_, i) => balanceByYear[i] ?? 0) }, { name: 'Without prepayments', values: plainByYear }] : [{ name: 'Balance', values: plainByYear }],
            format: 'money',
            xTitle: 'Years',
          },
        ],
        stats: {
          'Monthly payment (EMI)': money(payment),
          ...(costs ? { 'Total monthly outgo': money(payment + costs) } : {}),
          'Total interest': money(interest),
          ...(hasExtras ? { 'Interest saved by prepaying': money(saved), 'Loan ends earlier by': yearsMonths(monthsSaved) } : {}),
          ...(start ? { 'First EMI': dateOf(1), 'Last EMI (payoff date)': dateOf(plan.months) } : {}),
          'Total of payments': money(totalPaid),
          'Interest as % of loan': pct((interest / o.principal) * 100, 1),
          'Number of payments': plan.months,
        },
        table: table([o.schedule === 'monthly' ? 'Month' : 'Year', ...(start ? [o.schedule === 'monthly' ? 'Date' : 'Year ends'] : []), 'Principal paid', 'Interest paid', ...(hasExtras ? ['Prepaid'] : []), 'Balance left'], rows),
      };
    }
  ),

  'paypal-stripe-fee-calculator': defineProcessor(
    z.object({
      amount: num(),
      mode: z.enum(['receive', 'charge']).optional().default('receive'),
      preset: z.enum([...(Object.keys(FEE_PRESETS) as [string, ...string[]]), 'custom']).optional().default('paypal-us'),
      percent: optionalNum(),
      fixed: optionalNum(),
    }),
    (o) => {
      if (o.amount <= 0) throw new ToolError('Enter an amount above 0', 'INVALID_INPUT');
      const p = o.preset === 'custom' ? { label: 'Custom fee', percent: o.percent ?? 0, fixed: o.fixed ?? 0 } : FEE_PRESETS[o.preset];
      if (p.percent < 0 || p.percent >= 100 || p.fixed < 0) throw new ToolError('Enter a percentage under 100% and a fixed fee of 0 or more', 'INVALID_INPUT');
      const describe = (q: { percent: number; fixed: number }) => {
        if (o.mode === 'charge') {
          const gross = grossUp(o.amount, q.percent, q.fixed);
          return { gross, fee: gross - o.amount, net: o.amount };
        }
        const { fee, net } = feeFor(o.amount, q.percent, q.fixed);
        return { gross: o.amount, fee, net };
      };
      const r = describe(p);
      if (r.net < 0) throw new ToolError('The fee is larger than the payment', 'INVALID_INPUT');
      const rows = Object.values(FEE_PRESETS).map((q) => {
        const x = describe(q);
        return [q.label, `${fmt(q.percent)}% + ${money(q.fixed)}`, money(x.gross), money(x.fee), money(x.net)];
      });
      return {
        result: o.mode === 'charge' ? `Charge ${money(r.gross)} to receive ${money(o.amount)}` : `You receive ${money(r.net)} (fee ${money(r.fee)})`,
        stats: {
          ...(o.mode === 'charge' ? { 'Amount to charge': money(r.gross) } : { 'You receive': money(r.net) }),
          Fee: money(r.fee),
          'Fee as % of payment': pct((r.fee / r.gross) * 100),
          'Rate used': `${fmt(p.percent)}% + ${money(p.fixed)}`,
        },
        table: table(['Provider and payment type', 'Typical rate', 'Customer pays', 'Fee', 'You receive'], rows),
      };
    }
  ),

  'hours-calculator': defineProcessor(
    z.object({
      mode: z.enum(['between', 'timesheet']).optional().default('between'),
      start: z.string().optional().default(''),
      end: z.string().optional().default(''),
      breakMinutes: num(0),
      shifts: optionalText(),
      rate: optionalNum(),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      let rows: (string | number)[][] = [];
      let total = 0;
      if (o.mode === 'between') {
        if (!o.start || !o.end) throw new ToolError('Enter a start and an end time', 'MISSING_INPUT');
        const span = minutesBetween(o.start, o.end);
        if (o.breakMinutes < 0 || o.breakMinutes > span) throw new ToolError('The break cannot be longer than the time worked', 'INVALID_INPUT');
        total = span - o.breakMinutes;
      } else {
        const lines = o.shifts.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        if (!lines.length) throw new ToolError('Enter one shift per line, e.g. "09:00 - 17:30, 30" (break minutes optional)', 'MISSING_INPUT');
        rows = lines.map((line, i) => {
          // "Mon 9:00 - 17:30, 30" -> start, end, break
          const m = line.match(/(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)\s*(?:-|–|to)\s*(\d{1,2}(?::\d{2})?\s*(?:am|pm)?)(?:\s*[,;]\s*(\d+))?/i);
          if (!m) throw new ToolError(`Line ${i + 1}: write the shift as start - end, e.g. 09:00 - 17:30`, 'INVALID_INPUT');
          const span = minutesBetween(m[1], m[2]);
          const brk = Number(m[3] ?? 0);
          if (brk > span) throw new ToolError(`Line ${i + 1}: the break is longer than the shift`, 'INVALID_INPUT');
          total += span - brk;
          const label = line.slice(0, m.index).trim();
          return [label || `Shift ${i + 1}`, `${m[1].trim()} – ${m[2].trim()}`, brk ? `${brk} min` : '—', hm(span - brk), fmt((span - brk) / 60)];
        });
      }
      const decimal = total / 60;
      return {
        result: `${hm(total)} (${fmt(decimal)} hours)`,
        steps: [
          ...(o.mode === 'between' ? [`From ${o.start} to ${o.end} is ${hm(total + o.breakMinutes)}${o.breakMinutes ? `, minus a ${o.breakMinutes}-minute break = ${hm(total)}` : ''}`] : [`Add up the ${rows.length} shifts: ${hm(total)}`]),
          `In decimal hours: ${total} minutes ÷ 60 = ${fmt(decimal)}`,
          ...(o.rate !== undefined ? [`Pay: ${fmt(decimal)} × ${money(o.rate)} = ${money(decimal * o.rate)}`] : []),
        ],
        stats: {
          'Time worked': hm(total),
          'Decimal hours': fmt(decimal),
          Minutes: total.toLocaleString('en-US'),
          ...(o.rate !== undefined ? { [`Pay at ${money(o.rate)}/h`]: money(decimal * o.rate) } : {}),
        },
        ...(rows.length ? { table: table(['Day', 'Shift', 'Break', 'Worked', 'Hours'], rows) } : {}),
      };
    }
  ),

  'calorie-calculator': defineProcessor(
    z.object({
      sex: z.enum(['male', 'female']).optional().default('female'),
      age: z.coerce.number().int().min(15, 'This calculator is for ages 15 to 80').max(80, 'This calculator is for ages 15 to 80'),
      units: z.enum(['metric', 'imperial']).optional().default('metric'),
      heightCm: optionalNum(),
      weightKg: optionalNum(),
      heightFt: optionalNum(),
      heightIn: optionalNum(),
      weightLb: optionalNum(),
      activity: z.enum(['1.2', '1.375', '1.55', '1.725', '1.9']).optional().default('1.375'),
    }),
    (o) => {
      const heightCm = o.units === 'metric' ? o.heightCm : ((o.heightFt ?? 0) * 12 + (o.heightIn ?? 0)) * 2.54;
      const weightKg = o.units === 'metric' ? o.weightKg : o.weightLb !== undefined ? o.weightLb * 0.45359237 : undefined;
      if (!heightCm || !weightKg) throw new ToolError('Enter your height and weight', 'MISSING_INPUT');
      if (heightCm < 120 || heightCm > 230 || weightKg < 30 || weightKg > 300) throw new ToolError('Check your height and weight - they look outside the normal adult range', 'INVALID_INPUT');
      const base = bmr(o.sex, weightKg, heightCm, o.age);
      const tdee = base * Number(o.activity);
      const floor = o.sex === 'male' ? 1500 : 1200;
      const kgWeek = o.units === 'metric';
      const goals: [string, number][] = [
        ['Maintain weight', 0],
        [kgWeek ? 'Mild weight loss (0.25 kg/week)' : 'Mild weight loss (0.5 lb/week)', -250],
        [kgWeek ? 'Weight loss (0.5 kg/week)' : 'Weight loss (1 lb/week)', -500],
        [kgWeek ? 'Fast weight loss (1 kg/week)' : 'Fast weight loss (2 lb/week)', -1000],
        [kgWeek ? 'Mild weight gain (0.25 kg/week)' : 'Mild weight gain (0.5 lb/week)', 250],
        [kgWeek ? 'Weight gain (0.5 kg/week)' : 'Weight gain (1 lb/week)', 500],
      ];
      const rows = goals.map(([label, delta]) => {
        const kcal = Math.round(tdee + delta);
        return [label, `${kcal.toLocaleString('en-US')} kcal`, kcal < floor ? `Below ${floor} kcal - not recommended without medical advice` : ''];
      });
      return {
        result: `About ${Math.round(tdee).toLocaleString('en-US')} calories a day to maintain your weight`,
        steps: [
          `BMR (Mifflin-St Jeor) = 10 × weight + 6.25 × height − 5 × age ${o.sex === 'male' ? '+ 5' : '− 161'}`,
          `= 10 × ${weightKg.toFixed(1)} + 6.25 × ${heightCm.toFixed(1)} − 5 × ${o.age} ${o.sex === 'male' ? '+ 5' : '− 161'} = ${Math.round(base)} kcal`,
          `TDEE = BMR × activity factor = ${Math.round(base)} × ${o.activity} = ${Math.round(tdee)} kcal`,
        ],
        chart: { type: 'bar', labels: ['Fast loss', 'Loss', 'Mild loss', 'Maintain', 'Mild gain', 'Gain'], series: [{ name: 'kcal per day', values: [-1000, -500, -250, 0, 250, 500].map((d) => Math.round(tdee + d)) }], format: 'number' },
        stats: {
          'Maintenance (TDEE)': `${Math.round(tdee).toLocaleString('en-US')} kcal/day`,
          'Basal metabolic rate (BMR)': `${Math.round(base).toLocaleString('en-US')} kcal/day`,
          'Protein (1.6 g/kg)': `${Math.round(weightKg * 1.6)} g/day`,
        },
        table: table(['Goal', 'Calories per day', 'Note'], rows),
      };
    }
  ),

  'cpm-calculator': defineProcessor(
    z.object({
      solve: z.enum(['cpm', 'cost', 'impressions']).optional().default('cpm'),
      cost: optionalNum(),
      impressions: optionalNum(),
      cpm: optionalNum(),
      clicks: optionalNum(),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      let { cost, impressions, cpm } = o;
      if (o.solve === 'cpm') {
        if (cost === undefined || !impressions) throw new ToolError('Enter the total cost and the number of impressions', 'MISSING_INPUT');
        cpm = (cost / impressions) * 1000;
      } else if (o.solve === 'cost') {
        if (cpm === undefined || impressions === undefined) throw new ToolError('Enter the CPM and the number of impressions', 'MISSING_INPUT');
        cost = (cpm * impressions) / 1000;
      } else {
        if (cost === undefined || !cpm) throw new ToolError('Enter the total cost and the CPM', 'MISSING_INPUT');
        impressions = (cost / cpm) * 1000;
      }
      if (cost! < 0 || impressions! < 0 || cpm! < 0) throw new ToolError('Values cannot be negative', 'INVALID_INPUT');
      const label = { cpm: `CPM: ${money(cpm!)}`, cost: `Campaign cost: ${money(cost!)}`, impressions: `Impressions: ${Math.round(impressions!).toLocaleString('en-US')}` }[o.solve];
      const main = { cpm: { 'CPM (cost per 1,000)': money(cpm!) }, cost: { 'Total cost': money(cost!) }, impressions: { Impressions: Math.round(impressions!).toLocaleString('en-US') } }[o.solve];
      return {
        result: label,
        steps: [
          { cpm: `CPM = cost ÷ impressions × 1,000 = ${money(cost!)} ÷ ${Math.round(impressions!).toLocaleString('en-US')} × 1,000 = ${money(cpm!)}`, cost: `Cost = CPM × impressions ÷ 1,000 = ${money(cpm!)} × ${Math.round(impressions!).toLocaleString('en-US')} ÷ 1,000 = ${money(cost!)}`, impressions: `Impressions = cost ÷ CPM × 1,000 = ${money(cost!)} ÷ ${money(cpm!)} × 1,000 = ${Math.round(impressions!).toLocaleString('en-US')}` }[o.solve],
        ],
        stats: {
          ...main,
          'CPM (cost per 1,000)': money(cpm!),
          'Total cost': money(cost!),
          Impressions: Math.round(impressions!).toLocaleString('en-US'),
          'Cost per impression': (cost! / impressions!).toFixed(5),
          ...(o.clicks !== undefined && impressions
            ? { 'CTR (click-through rate)': pct((o.clicks / impressions) * 100), ...(o.clicks ? { 'CPC (cost per click)': money(cost! / o.clicks) } : {}) }
            : {}),
        },
      };
    }
  ),
};

// Home, car, personal and tractor loan pages are the EMI calculator with their own starting values and guides
for (const slug of ['home-loan-emi-calculator', 'car-loan-emi-calculator', 'personal-loan-emi-calculator', 'tractor-loan-emi-calculator']) {
  processors[slug] = processors['loan-emi-calculator'];
}
