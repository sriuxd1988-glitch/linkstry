import { z } from 'zod';
import { defineProcessor, ProcessorMap, ToolError, text, bool, num, table } from '../define';
import { parseUserAgent } from './web';
import { CURRENCY_CODES, formatMoney, type Currency } from '@/lib/money';
import { SMALL_STYLES, smallText, type SmallStyle } from '@/lib/small-text';
import { IDENTITY_FIELDS, identitiesToCsv, LOCALES, makeIdentity, type Country } from '@/lib/fake-identity';

/**
 * Fun & utility tools: text effects, randomness and everyday calculators.
 * Runs in the browser.
 */

function randomInt(maxExclusive: number): number {
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  do globalThis.crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % maxExclusive;
}

const money = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (n: number) => `${n.toFixed(2)}%`;
const fmt4 = (n: number) => Number(n.toFixed(6)).toString();
/** The calculator page sends the visitor's currency; without one, amounts are plain numbers */
const currencyField = z.enum(CURRENCY_CODES).optional();
const cash = (c?: Currency) => (n: number) => (c ? formatMoney(n, c) : money(n));

// ---------- Text effects ----------

const ZALGO_DOWN = Array.from('̖̗̘̙̜̝̞̟̠̤̥̦̩̪̫̬̭̮̯̰̱̲̳̹̺̻̼͇͈͉͍͎͓͔͕͖͙͚̣ͅ');
// Marks drawn through the middle of a letter (overlays)
const ZALGO_MID = Array.from('̴̵̶̷̸̡̢̧̨̛͜͢͟͝͞͠');
const ZALGO_UP = Array.from({ length: 0x36f - 0x300 + 1 }, (_, i) => String.fromCharCode(0x300 + i)).filter((c) => !ZALGO_DOWN.includes(c) && !ZALGO_MID.includes(c));

export function glitch(s: string, intensity: number, direction: 'all' | 'up' | 'down' | 'middle' = 'all'): string {
  return Array.from(s)
    .map((c) => {
      if (/\s/.test(c)) return c;
      let out = c;
      const n = Math.max(1, Math.round(intensity * 1.5));
      const add = (marks: string[], count: number) => {
        for (let i = 0; i < count; i++) out += marks[randomInt(marks.length)];
      };
      if (direction === 'all' || direction === 'up') add(ZALGO_UP, n);
      if (direction === 'all' || direction === 'middle') add(ZALGO_MID, direction === 'middle' ? n : Math.ceil(n / 4));
      if (direction === 'all' || direction === 'down') add(ZALGO_DOWN, n);
      return out;
    })
    .join('');
}

/** Remove glitch marks (combining characters) - turns Zalgo text back into normal text */
export const cleanGlitch = (s: string) => s.normalize('NFD').replace(/[̀-ͯ҉᪰-᫿᷀-᷿⃐-⃿︠-︯]/g, '').normalize('NFC');

/** Unicode "Mathematical Alphanumeric" alphabets: code point of A, a and 0 (where they exist) */
const MATH: Record<string, { A?: number; a?: number; d?: number; except?: Record<string, string> }> = {
  bold: { A: 0x1d400, a: 0x1d41a, d: 0x1d7ce },
  italic: { A: 0x1d434, a: 0x1d44e, except: { h: 'ℎ' } },
  'bold-italic': { A: 0x1d468, a: 0x1d482 },
  script: { A: 0x1d4d0, a: 0x1d4ea },
  fraktur: { A: 0x1d56c, a: 0x1d586 },
  'double-struck': {
    A: 0x1d538,
    a: 0x1d552,
    d: 0x1d7d8,
    except: { C: 'ℂ', H: 'ℍ', N: 'ℕ', P: 'ℙ', Q: 'ℚ', R: 'ℝ', Z: 'ℤ' },
  },
  'sans-bold': { A: 0x1d5d4, a: 0x1d5ee, d: 0x1d7ec },
  monospace: { A: 0x1d670, a: 0x1d68a, d: 0x1d7f6 },
  fullwidth: { A: 0xff21, a: 0xff41, d: 0xff10 },
  squared: { A: 0x1f130 },
  'negative-squared': { A: 0x1f170 },
};
const SMALL_CAPS = 'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ';

export const FANCY_STYLES: [string, string][] = [
  ['outline', 'Bubble ⓐⓑⓒ'],
  ['filled', 'Filled bubble 🅐🅑🅒'],
  ['bold', 'Bold 𝐀𝐁𝐂'],
  ['italic', 'Italic 𝐴𝐵𝐶'],
  ['bold-italic', 'Bold italic 𝑨𝑩𝑪'],
  ['script', 'Script 𝓐𝓑𝓒'],
  ['fraktur', 'Gothic 𝕬𝕭𝕮'],
  ['double-struck', 'Double-struck 𝔸𝔹ℂ'],
  ['sans-bold', 'Sans bold 𝗔𝗕𝗖'],
  ['monospace', 'Monospace 𝙰𝙱𝙲'],
  ['fullwidth', 'Wide ＡＢＣ'],
  ['squared', 'Squared 🄰🄱🄲'],
  ['negative-squared', 'Negative squared 🅰🅱🅲'],
  ['small-caps', 'Small caps ᴀʙᴄ'],
  ['strike', 'S̶t̶r̶i̶k̶e̶'],
  ['underline', 'U̲n̲d̲e̲r̲l̲i̲n̲e̲'],
];

export function fancy(s: string, style: string): string {
  return Array.from(s)
    .map((c) => {
      const code = c.charCodeAt(0);
      const isUpper = c >= 'A' && c <= 'Z', isLower = c >= 'a' && c <= 'z', isDigit = c >= '0' && c <= '9';
      switch (style) {
        case 'outline':
          if (isLower) return String.fromCodePoint(0x24d0 + code - 97);
          if (isUpper) return String.fromCodePoint(0x24b6 + code - 65);
          if (c === '0') return '⓪';
          if (isDigit) return String.fromCodePoint(0x2460 + code - 49);
          return c;
        case 'filled':
          if (isUpper || isLower) return String.fromCodePoint(0x1f150 + c.toUpperCase().charCodeAt(0) - 65);
          if (c === '0') return '⓿';
          if (isDigit) return String.fromCodePoint(0x2776 + code - 49);
          return c;
        case 'small-caps':
          return isLower ? SMALL_CAPS[code - 97] : c;
        case 'strike':
          return /\s/.test(c) ? c : c + '̶';
        case 'underline':
          return c + '̲';
      }
      const alpha = MATH[style];
      if (!alpha) return c;
      if (alpha.except?.[c]) return alpha.except[c];
      // Squared letters only exist in capitals
      if ((isUpper || (isLower && !alpha.a)) && alpha.A) return String.fromCodePoint(alpha.A + c.toUpperCase().charCodeAt(0) - 65);
      if (isLower && alpha.a) return String.fromCodePoint(alpha.a + code - 97);
      if (isDigit && alpha.d) return String.fromCodePoint(alpha.d + code - 48);
      return c;
    })
    .join('');
}

/** Kept for the original two bubble styles */
export const bubble = (s: string, style: 'outline' | 'filled') => fancy(s, style);

const FLIP: Record<string, string> = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z',
  A: '∀', B: 'ꓭ', C: 'Ɔ', D: 'ꓷ', E: 'Ǝ', F: 'Ⅎ', G: '⅁', H: 'H', I: 'I', J: 'ſ', K: 'ꓘ', L: '˥', M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Ό', R: 'ꓤ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X', Y: '⅄', Z: 'Z',
  '1': 'Ɩ', '2': 'ᄅ', '3': 'Ɛ', '4': 'ㄣ', '5': 'ϛ', '6': '9', '7': 'ㄥ', '8': '8', '9': '6', '0': '0',
  '.': '˙', ',': "'", "'": ',', '"': '„', '!': '¡', '?': '¿', '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', _: '‾', ';': '؛',
};

/** Rotate text 180°: flip each character and (by default) reverse the order, line by line */
export const upsideDown = (s: string, reverse = true) => {
  const flipLine = (line: string) => {
    const chars = Array.from(line).map((c) => FLIP[c] ?? c);
    return (reverse ? chars.reverse() : chars).join('');
  };
  const lines = s.split('\n').map(flipLine);
  // Rotating a whole block also puts the last line first
  return (reverse ? lines.reverse() : lines).join('\n');
};

// ---------- Dice ----------

export interface DiceRoll {
  notation: string;
  rolls: number[];
  kept: number[];
  modifier: number;
  total: number;
}

/** Roll dice notation such as 2d6, d20+5, 4d6kh3 (keep highest 3), 2d20kl1, 3d% */
export function rollNotation(notation: string): DiceRoll {
  const m = notation.trim().toLowerCase().match(/^(\d*)d(\d+|%)(?:(kh|kl)(\d+))?(?:\s*([+-])\s*(\d+))?$/);
  if (!m) throw new ToolError(`"${notation}" is not dice notation - try 2d6, d20+5 or 4d6kh3`, 'INVALID_DICE');
  const count = m[1] ? Number(m[1]) : 1;
  const sides = m[2] === '%' ? 100 : Number(m[2]);
  if (count < 1 || count > 100) throw new ToolError('Roll between 1 and 100 dice at a time', 'INVALID_DICE');
  if (sides < 2 || sides > 1000) throw new ToolError('Dice need between 2 and 1000 sides', 'INVALID_DICE');
  const rolls = Array.from({ length: count }, () => randomInt(sides) + 1);
  let kept = rolls;
  if (m[3]) {
    const keep = Math.min(Number(m[4]), count);
    const sorted = [...rolls].sort((a, b) => (m[3] === 'kh' ? b - a : a - b));
    kept = sorted.slice(0, keep);
  }
  const modifier = m[5] ? (m[5] === '-' ? -1 : 1) * Number(m[6]) : 0;
  return { notation: notation.trim(), rolls, kept, modifier, total: kept.reduce((a, b) => a + b, 0) + modifier };
}

// ---------- Dates ----------

/** Parse YYYY-MM-DD as a local calendar date (no timezone shift) */
function parseDate(s: string, label: string): Date {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(NaN);
  if (Number.isNaN(d.getTime())) throw new ToolError(`Enter a valid ${label}`, 'INVALID_DATE');
  return d;
}

const today = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

const dayNumber = (d: Date) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
const fromDayNumber = (n: number) => {
  const u = new Date(n * 86400000);
  return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
};
const isWeekend = (d: Date) => d.getDay() === 0 || d.getDay() === 6;

/** a plus n calendar months, clamped to the end of shorter months (Jan 31 + 1 month = Feb 28/29) */
function addMonths(a: Date, n: number): Date {
  const target = new Date(a.getFullYear(), a.getMonth() + n, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  return new Date(target.getFullYear(), target.getMonth(), Math.min(a.getDate(), lastDay));
}

/** Calendar difference in whole years, months and days (a <= b) */
export function ymd(a: Date, b: Date) {
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (addMonths(a, months) > b) months--;
  const days = dayNumber(b) - dayNumber(addMonths(a, months));
  return { years: Math.floor(months / 12), months: months % 12, days };
}

const plural = (n: number, word: string) => `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`;
const WEEKDAY = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long' });
const LONG_DATE = (d: Date) => d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

const ZODIAC: [string, number, number][] = [
  ['♑ Capricorn', 1, 19], ['♒ Aquarius', 2, 18], ['♓ Pisces', 3, 20], ['♈ Aries', 4, 19], ['♉ Taurus', 5, 20], ['♊ Gemini', 6, 20],
  ['♋ Cancer', 7, 22], ['♌ Leo', 8, 22], ['♍ Virgo', 9, 22], ['♎ Libra', 10, 22], ['♏ Scorpio', 11, 21], ['♐ Sagittarius', 12, 21], ['♑ Capricorn', 12, 31],
];
/** Western star sign: the first sign whose end date is on or after the birthday */
export const starSign = (d: Date) => ZODIAC.find(([, month, day]) => d.getMonth() + 1 < month || (d.getMonth() + 1 === month && d.getDate() <= day))![0];

export function generation(year: number): string {
  if (year >= 2013) return 'Generation Alpha';
  if (year >= 1997) return 'Generation Z';
  if (year >= 1981) return 'Millennial (Gen Y)';
  if (year >= 1965) return 'Generation X';
  if (year >= 1946) return 'Baby Boomer';
  if (year >= 1928) return 'Silent Generation';
  return 'Greatest Generation';
}

// ---------- Cards ----------

const CARD_BRANDS: [string, RegExp, number[]][] = [
  ['American Express', /^3[47]/, [15]],
  ['Diners Club', /^3(0[0-5]|[68])/, [14, 16, 19]],
  ['JCB', /^35(2[89]|[3-8])/, [16, 17, 18, 19]],
  ['Visa', /^4/, [13, 16, 19]],
  // 51-55 and the 2221-2720 range
  ['Mastercard', /^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d{2}|27[01]\d|2720)/, [16]],
  ['Discover', /^(6011|65|64[4-9])/, [16, 19]],
  ['UnionPay', /^62/, [16, 17, 18, 19]],
  ['Maestro', /^(5[06-9]|6)/, [12, 13, 14, 15, 16, 17, 18, 19]],
];

export function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** How the number is printed on the card: Amex 4-6-5, most others groups of 4 */
const groupCard = (digits: string, brand?: string) =>
  brand === 'American Express' && digits.length === 15 ? `${digits.slice(0, 4)} ${digits.slice(4, 10)} ${digits.slice(10)}` : digits.replace(/(\d{4})(?=\d)/g, '$1 ');

// ---------- YouTube ----------

export function youtubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  try {
    const url = new URL(s.includes('://') ? s : `https://${s}`);
    const host = url.hostname.replace(/^(www\.|m\.|music\.)/, '');
    if (host === 'youtu.be') return url.pathname.slice(1, 12) || null;
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = url.searchParams.get('v');
      if (v) return v.slice(0, 11);
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/);
      return m ? m[1] : null;
    }
  } catch {
    // not a URL
  }
  return null;
}

// ---------- GPA ----------

const GRADE_POINTS: Record<string, number> = {
  'A+': 4.0, A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7, 'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, 'D-': 0.7, F: 0,
};

/** Percentage to letter grade on the common US scale (93+ = A, 90 = A-, ...) */
export function percentToLetter(p: number): string {
  const scale: [number, string][] = [[97, 'A+'], [93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [67, 'D+'], [63, 'D'], [60, 'D-']];
  return scale.find(([min]) => p >= min)?.[1] ?? 'F';
}

// ---------- Processors ----------

const dateField = (label: string) => z.string({ required_error: `Enter a ${label}` }).min(1, `Enter a ${label}`);

// ---------- Test card numbers ----------

/** Published test numbers from payment providers' sandbox documentation - they never charge real money */
export const GATEWAY_TEST_CARDS: [string, string, string][] = [
  ['Visa', '4242 4242 4242 4242', 'Stripe - succeeds'],
  ['Visa (debit)', '4000 0566 5566 5556', 'Stripe - succeeds'],
  ['Mastercard', '5555 5555 5555 4444', 'Stripe - succeeds'],
  ['Mastercard (2-series)', '2223 0031 2200 3222', 'Stripe - succeeds'],
  ['American Express', '3782 822463 10005', 'Stripe - succeeds'],
  ['Discover', '6011 1111 1111 1117', 'Stripe - succeeds'],
  ['Diners Club', '3056 9300 0902 0004', 'Stripe - succeeds'],
  ['JCB', '3566 0020 2036 0505', 'Stripe - succeeds'],
  ['UnionPay', '6200 0000 0000 0005', 'Stripe - succeeds'],
  ['Visa', '4000 0000 0000 0002', 'Stripe - declined (generic)'],
  ['Visa', '4000 0000 0000 9995', 'Stripe - declined (insufficient funds)'],
  ['Visa', '4000 0027 6000 3184', 'Stripe - requires 3D Secure authentication'],
];

const TEST_BRANDS: Record<string, { prefixes: string[]; length: number; cvv: number }> = {
  visa: { prefixes: ['4'], length: 16, cvv: 3 },
  mastercard: { prefixes: ['51', '52', '53', '54', '55', '2221', '2720'], length: 16, cvv: 3 },
  amex: { prefixes: ['34', '37'], length: 15, cvv: 4 },
  discover: { prefixes: ['6011', '65'], length: 16, cvv: 3 },
  jcb: { prefixes: ['3528', '3589'], length: 16, cvv: 3 },
  diners: { prefixes: ['36', '38'], length: 14, cvv: 3 },
  unionpay: { prefixes: ['62'], length: 16, cvv: 3 },
  rupay: { prefixes: ['60', '65', '81', '82'], length: 16, cvv: 3 },
};

/** The Luhn check digit that makes `partial` + digit pass the checksum */
export function luhnCheckDigit(partial: string): number {
  let sum = 0;
  for (let i = 0; i < partial.length; i++) {
    let d = Number(partial[partial.length - 1 - i]);
    // Starting next to the check digit, every second digit is doubled
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return (10 - (sum % 10)) % 10;
}

export function randomTestCard(brand: string): { number: string; cvv: string; expiry: string } {
  const b = TEST_BRANDS[brand];
  const prefix = b.prefixes[randomInt(b.prefixes.length)];
  let body = prefix;
  while (body.length < b.length - 1) body += String(randomInt(10));
  const number = body + luhnCheckDigit(body);
  const now = new Date();
  const year = now.getFullYear() + 1 + randomInt(4);
  const month = 1 + randomInt(12);
  return { number, cvv: Array.from({ length: b.cvv }, () => randomInt(10)).join(''), expiry: `${String(month).padStart(2, '0')}/${String(year).slice(2)}` };
}

export const processors: ProcessorMap = {
  'glitch-text-generator': defineProcessor(
    z.object({
      text: text().max(5000),
      intensity: z.coerce.number().int().min(1).max(10).optional().default(3),
      direction: z.enum(['all', 'up', 'down', 'middle']).optional().default('all'),
      mode: z.enum(['glitch', 'clean']).optional().default('glitch'),
    }),
    (o) => {
      if (o.mode === 'clean') {
        const result = cleanGlitch(o.text);
        return { result, stats: { 'Marks removed': [...o.text.normalize('NFD')].length - [...result.normalize('NFD')].length } };
      }
      const result = glitch(o.text, o.intensity, o.direction);
      return { result, stats: { Characters: [...result].length.toLocaleString('en-US'), Note: [...result].length > 280 ? '⚠ Over 280 characters - too long for an X post' : 'Fits in an X post' } };
    }
  ),

  'bubble-text-generator': defineProcessor(
    z.object({ text: text().max(5000), style: z.enum(['all', ...FANCY_STYLES.map(([k]) => k)] as [string, ...string[]]).optional().default('outline') }),
    (o) => {
      if (o.style === 'all') {
        const rows = FANCY_STYLES.map(([key, label]) => [label, fancy(o.text, key)]);
        return { result: rows.map((r) => r[1]).join('\n'), table: table(['Style', 'Text'], rows) };
      }
      return { result: fancy(o.text, o.style) };
    }
  ),

  'upside-down-text-generator': defineProcessor(z.object({ text: text().max(5000), reverse: bool(true) }), (o) => ({ result: upsideDown(o.text, o.reverse) })),

  'dice-roller': defineProcessor(
    z.object({
      count: z.coerce.number().int().min(1).max(100).optional().default(2),
      sides: z.coerce.number().int().min(2).max(1000).optional().default(6),
      notation: z.string().max(200).optional().default(''),
    }),
    (o) => {
      const faces = '⚀⚁⚂⚃⚄⚅';
      if (o.notation.trim()) {
        // Several rolls can be separated by commas, e.g. "1d20+5, 2d6+3"
        const results = o.notation.split(/\s*,\s*/).filter(Boolean).slice(0, 20).map(rollNotation);
        // Separate rolls (attack, damage...) are not added together
        const single = results.length === 1 ? results[0] : null;
        return {
          result: results.map((r) => `${r.notation}: ${r.total}`).join('\n'),
          stats: single ? { Total: single.total, Rolls: single.rolls.join(', ') } : { 'Rolls made': results.length },
          table: table(
            ['Roll', 'Dice', 'Kept', 'Modifier', 'Total'],
            results.map((r) => [r.notation, r.rolls.join(', '), r.kept.length === r.rolls.length ? 'all' : r.kept.join(', '), r.modifier ? (r.modifier > 0 ? `+${r.modifier}` : String(r.modifier)) : '—', r.total])
          ),
        };
      }
      const rolls = Array.from({ length: o.count }, () => randomInt(o.sides) + 1);
      const total = rolls.reduce((a, b) => a + b, 0);
      return {
        result: (o.sides === 6 ? rolls.map((r) => faces[r - 1]).join(' ') + '\n' : '') + rolls.join(', '),
        stats: {
          Total: total,
          Average: (total / rolls.length).toFixed(2),
          Highest: Math.max(...rolls),
          Lowest: Math.min(...rolls),
          ...(o.sides === 20 && rolls.includes(20) ? { 'Natural 20': '🎉 Critical hit!' } : {}),
        },
      };
    }
  ),

  'virtual-coin-flip': defineProcessor(z.object({ count: z.coerce.number().int().min(1).max(1000).optional().default(1) }), (o) => {
    const flips = Array.from({ length: o.count }, () => (randomInt(2) ? 'Heads' : 'Tails'));
    const heads = flips.filter((f) => f === 'Heads').length;
    let streak = 1, best = 1, bestSide = flips[0];
    for (let i = 1; i < flips.length; i++) {
      streak = flips[i] === flips[i - 1] ? streak + 1 : 1;
      if (streak > best) [best, bestSide] = [streak, flips[i]];
    }
    return {
      result: o.count === 1 ? `🪙 ${flips[0]}!` : flips.map((f) => f[0]).join(' '),
      stats: {
        Heads: heads,
        Tails: o.count - heads,
        'Heads %': pct((heads / o.count) * 100),
        ...(o.count > 1 ? { 'Longest streak': `${best} × ${bestSide}` } : {}),
      },
    };
  }),

  'age-calculator': defineProcessor(z.object({ birthDate: dateField('date of birth'), asOf: z.string().optional().default('') }), (o) => {
    const birth = parseDate(o.birthDate, 'date of birth');
    const asOf = o.asOf ? parseDate(o.asOf, '"age on" date') : today();
    if (birth > asOf) throw new ToolError('Date of birth must be before the "age on" date', 'INVALID_RANGE');
    const { years, months, days } = ymd(birth, asOf);
    const totalDays = dayNumber(asOf) - dayNumber(birth);
    // Use the same rule as the age itself: a 29 February birthday falls on 28 February in other years
    const anniversary = addMonths(birth, 12 * years);
    const isBirthday = dayNumber(anniversary) === dayNumber(asOf);
    const next = isBirthday ? asOf : addMonths(birth, 12 * (years + 1));
    const untilBirthday = dayNumber(next) - dayNumber(asOf);
    // The next round-number milestone in days lived (10,000, 15,000, 20,000...)
    const milestone = Math.ceil((totalDays + 1) / 5000) * 5000;
    const milestoneDate = fromDayNumber(dayNumber(birth) + milestone);
    return {
      result: `${plural(years, 'year')}, ${plural(months, 'month')} and ${plural(days, 'day')}`,
      steps: [
        `From ${LONG_DATE(birth)} to ${LONG_DATE(asOf)}`,
        `Count whole years first (${years}), then whole months (${months}), then the remaining days (${days})`,
        `Total days lived: ${totalDays.toLocaleString('en-US')}`,
      ],
      stats: {
        'Exact age': `${plural(years, 'year')}, ${plural(months, 'month')}, ${plural(days, 'day')}`,
        Age: `${years} years`,
        'Total months': (years * 12 + months).toLocaleString('en-US'),
        'Total weeks': Math.floor(totalDays / 7).toLocaleString('en-US'),
        'Total days': totalDays.toLocaleString('en-US'),
        'Total hours (approx.)': (totalDays * 24).toLocaleString('en-US'),
        'Born on a': WEEKDAY(birth),
        'Next birthday': untilBirthday === 0 ? 'Today! 🎉' : `in ${plural(untilBirthday, 'day')}`,
        Turns: `${isBirthday ? years : years + 1} on ${LONG_DATE(next)}`,
        'Star sign': starSign(birth),
        Generation: generation(birth.getFullYear()),
        [`${milestone.toLocaleString('en-US')} days old on`]: LONG_DATE(milestoneDate),
      },
    };
  }),

  'between-dates-calculator': defineProcessor(
    z.object({
      mode: z.enum(['difference', 'add']).optional().default('difference'),
      startDate: dateField('start date'),
      endDate: z.string().optional().default(''),
      includeEnd: bool(false),
      amount: z.coerce.number().int().min(0).max(100_000).optional().default(30),
      unit: z.enum(['days', 'business-days', 'weeks', 'months', 'years']).optional().default('days'),
      direction: z.enum(['add', 'subtract']).optional().default('add'),
    }),
    (o) => {
      if (o.mode === 'add') {
        const start = parseDate(o.startDate, 'start date');
        const sign = o.direction === 'add' ? 1 : -1;
        let result: Date;
        if (o.unit === 'business-days') {
          // Step one day at a time, counting only Monday-Friday
          let n = dayNumber(start), left = o.amount;
          while (left > 0) {
            n += sign;
            if (!isWeekend(fromDayNumber(n))) left--;
          }
          result = fromDayNumber(n);
        } else if (o.unit === 'months' || o.unit === 'years') {
          result = addMonths(start, sign * o.amount * (o.unit === 'years' ? 12 : 1));
        } else {
          result = fromDayNumber(dayNumber(start) + sign * o.amount * (o.unit === 'weeks' ? 7 : 1));
        }
        const unitLabel = o.unit === 'business-days' ? 'business day' : o.unit.slice(0, -1);
        const iso = `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, '0')}-${String(result.getDate()).padStart(2, '0')}`;
        return {
          result: LONG_DATE(result),
          stats: {
            Result: LONG_DATE(result),
            'ISO date': iso,
            Calculation: `${LONG_DATE(start)} ${o.direction === 'add' ? '+' : '−'} ${plural(o.amount, unitLabel)}`,
            ...(isWeekend(result) && o.unit !== 'business-days' ? { Note: 'Falls on a weekend' } : {}),
          },
        };
      }
      if (!o.endDate) throw new ToolError('Enter an end date', 'MISSING_DATE');
      let a = parseDate(o.startDate, 'start date');
      let b = parseDate(o.endDate, 'end date');
      const reversed = a > b;
      if (reversed) [a, b] = [b, a];
      const days = dayNumber(b) - dayNumber(a) + (o.includeEnd ? 1 : 0);
      let business = 0;
      for (let d = dayNumber(a), end = dayNumber(b) + (o.includeEnd ? 1 : 0); d < end; d++) {
        const weekday = new Date(d * 86400000).getUTCDay();
        if (weekday !== 0 && weekday !== 6) business++;
      }
      const { years, months, days: rem } = ymd(a, b);
      return {
        result: `${plural(days, 'day')}${reversed ? ' (the end date is before the start date)' : ''}`,
        steps: [
          `${LONG_DATE(a)} to ${LONG_DATE(b)}${o.includeEnd ? ', counting the end date' : ''}`,
          `Days: ${days.toLocaleString('en-US')} = ${Math.floor(days / 7)} weeks and ${days % 7} days`,
          `Business days count only Monday to Friday: ${business.toLocaleString('en-US')} (public holidays are not removed)`,
        ],
        chart: { type: 'donut', items: [{ label: 'Business days', value: business }, { label: 'Weekend days', value: days - business }], format: 'number', center: { label: 'Days', value: days.toLocaleString('en-US') } },
        stats: {
          Days: days.toLocaleString('en-US'),
          Weeks: `${Math.floor(days / 7)} weeks ${days % 7} days`,
          'Years, months, days': `${years}y ${months}m ${rem}d`,
          'Business days (Mon-Fri)': business.toLocaleString('en-US'),
          'Weekend days': (days - business).toLocaleString('en-US'),
          Hours: (days * 24).toLocaleString('en-US'),
        },
      };
    }
  ),

  'bmi-calculator': defineProcessor(
    z.object({
      units: z.enum(['metric', 'imperial']).optional().default('metric'),
      weightKg: num(70),
      heightCm: num(175),
      weightLb: num(154),
      heightFt: num(5),
      heightIn: num(9),
      standard: z.enum(['who', 'asian']).optional().default('who'),
    }),
    (o) => {
      const kg = o.units === 'metric' ? o.weightKg : o.weightLb * 0.45359237;
      const m = o.units === 'metric' ? o.heightCm / 100 : (o.heightFt * 12 + o.heightIn) * 0.0254;
      if (kg <= 0 || m <= 0.3 || m > 3) throw new ToolError('Enter a realistic weight and height', 'INVALID_INPUT');
      const bmi = kg / (m * m);
      // WHO cut-offs, or the lower ones used for South Asians (Indian consensus guidelines and WHO Asia-Pacific)
      const asian = o.standard === 'asian';
      const [over, obese] = asian ? [23, 25] : [25, 30];
      const category = bmi < 18.5 ? 'Underweight' : bmi < over ? 'Healthy weight' : bmi < obese ? 'Overweight' : 'Obesity';
      const toUnit = (w: number) => (o.units === 'metric' ? `${w.toFixed(1)} kg` : `${(w / 0.45359237).toFixed(1)} lb`);
      const otherUnit = (w: number) => (o.units === 'metric' ? `${(w / 0.45359237).toFixed(1)} lb` : `${w.toFixed(1)} kg`);
      const [low, high] = [18.5 * m * m, (over - 0.1) * m * m];
      const gap = kg < low ? `Gain ${toUnit(low - kg)} to reach a healthy BMI` : kg > high ? `Lose ${toUnit(kg - high)} to reach a healthy BMI` : '✓ Within the healthy range';
      const ponderal = kg / m ** 3;
      // The detailed WHO table, with the Asian cut-offs where they differ
      const bands: [number, number, string][] = asian
        ? [[0, 16, 'Severe thinness'], [16, 17, 'Moderate thinness'], [17, 18.5, 'Mild thinness'], [18.5, 23, 'Healthy weight'], [23, 25, 'Overweight'], [25, 30, 'Obesity class I'], [30, Infinity, 'Obesity class II']]
        : [[0, 16, 'Severe thinness'], [16, 17, 'Moderate thinness'], [17, 18.5, 'Mild thinness'], [18.5, 25, 'Healthy weight'], [25, 30, 'Overweight'], [30, 35, 'Obesity class I'], [35, 40, 'Obesity class II'], [40, Infinity, 'Obesity class III']];
      const range = ([a, b]: [number, number, string]) => (a === 0 ? `Below ${b}` : b === Infinity ? `${a} and above` : `${a} - ${(b - 0.1).toFixed(1)}`);
      const detailed = bands.find(([a, b]) => bmi >= a && bmi < b)![2];
      return {
        result: `BMI ${bmi.toFixed(1)} - ${category}`,
        steps: [
          o.units === 'metric' ? `Height in metres: ${o.heightCm} cm ÷ 100 = ${m.toFixed(2)} m` : `Convert to metric: ${o.weightLb} lb = ${kg.toFixed(1)} kg; ${o.heightFt} ft ${o.heightIn} in = ${m.toFixed(2)} m`,
          `BMI = weight ÷ height² = ${kg.toFixed(1)} ÷ (${m.toFixed(2)} × ${m.toFixed(2)}) = ${bmi.toFixed(1)}`,
          `Healthy range for your height (BMI 18.5-${(over - 0.1).toFixed(1)}): ${toUnit(low)} to ${toUnit(high)}`,
          `Ponderal Index = weight ÷ height³ = ${kg.toFixed(1)} ÷ ${(m ** 3).toFixed(3)} = ${ponderal.toFixed(1)} kg/m³`,
        ],
        chart: {
          type: 'scale',
          value: bmi,
          min: 12,
          max: 42,
          valueLabel: bmi.toFixed(1),
          bands: [
            { label: 'Under', from: 12, to: 18.5, tone: 'info' },
            { label: 'Healthy', from: 18.5, to: over, tone: 'good' },
            { label: 'Over', from: over, to: obese, tone: 'warn' },
            { label: 'Obese', from: obese, to: 42, tone: 'bad' },
          ],
        },
        stats: {
          BMI: bmi.toFixed(1),
          Category: detailed === category ? category : `${category} (${detailed.toLowerCase()})`,
          'Healthy weight range': `${toUnit(low)} - ${toUnit(high)}`,
          [`Healthy range in ${o.units === 'metric' ? 'pounds' : 'kilograms'}`]: `${otherUnit(low)} - ${otherUnit(high)}`,
          'To reach a healthy BMI': gap,
          'BMI Prime': (bmi / over).toFixed(2),
          'Ponderal Index': `${ponderal.toFixed(1)} kg/m³`,
        },
        table: table(['BMI', asian ? 'Category (Asian cut-offs)' : 'Category (WHO)', ''], bands.map((b) => [range(b), b[2], b[2] === detailed ? '← you' : ''])),
        ...(asian ? { note: 'South Asians tend to have more body fat at the same BMI, so Indian guidelines treat 23 and above as overweight and 25 and above as obese.' } : {}),
      };
    }
  ),

  'profit-calculator': defineProcessor(
    z.object({
      cost: num(),
      price: num(),
      quantity: z.coerce.number().int().min(1).optional().default(1),
      fixedCosts: num(0),
      targetMargin: z.preprocess((v) => (v === '' || v == null ? undefined : v), z.coerce.number().min(0).max(99.99).optional()),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      if (o.cost < 0 || o.price < 0 || o.fixedCosts < 0) throw new ToolError('Cost, price and fixed costs cannot be negative', 'INVALID_INPUT');
      const revenue = o.price * o.quantity;
      const totalCost = o.cost * o.quantity + o.fixedCosts;
      const profit = revenue - totalCost;
      const perUnit = o.price - o.cost;
      const breakEven = perUnit > 0 ? Math.ceil(o.fixedCosts / perUnit) : null;
      return {
        result: `Profit: ${money(profit)}`,
        steps: [
          `Revenue = price × units = ${money(o.price)} × ${o.quantity} = ${money(revenue)}`,
          `Total cost = cost × units${o.fixedCosts ? ' + fixed costs' : ''} = ${money(o.cost)} × ${o.quantity}${o.fixedCosts ? ` + ${money(o.fixedCosts)}` : ''} = ${money(totalCost)}`,
          `Profit = ${money(revenue)} − ${money(totalCost)} = ${money(profit)}`,
          ...(revenue ? [`Margin = profit ÷ revenue × 100 = ${pct((profit / revenue) * 100)}; markup = (price − cost) ÷ cost × 100${o.cost ? ` = ${pct(((o.price - o.cost) / o.cost) * 100)}` : ''}`] : []),
        ],
        ...(profit > 0 ? { chart: { type: 'donut', items: [{ label: 'Costs', value: totalCost }, { label: 'Profit', value: profit }], format: 'money' } } : {}),
        stats: {
          Profit: money(profit),
          'Profit margin': revenue ? pct((profit / revenue) * 100) : '—',
          Revenue: money(revenue),
          'Total cost': money(totalCost),
          Markup: o.cost ? pct(((o.price - o.cost) / o.cost) * 100) : '—',
          'Profit per unit': money(perUnit),
          ...(o.fixedCosts ? { 'Break-even': breakEven === null ? 'Never - each sale loses money' : `${breakEven.toLocaleString('en-US')} units` } : {}),
          // margin = (price - cost) / price, so price = cost / (1 - margin)
          ...(o.targetMargin !== undefined ? { [`Price for a ${o.targetMargin}% margin`]: money(o.cost / (1 - o.targetMargin / 100)) } : {}),
        },
      };
    }
  ),

  'interest-calculator': defineProcessor(
    z.object({
      principal: num(),
      rate: num(),
      years: z.coerce.number().min(0.1, 'Enter a period of at least 0.1 years').max(100),
      compounding: z.enum(['simple', '1', '4', '12', '365']).optional().default('12'),
      monthlyContribution: num(0),
      inflation: num(0),
      currency: currencyField,
    }),
    (o) => {
      const money = cash(o.currency);
      if (o.principal < 0 || o.rate < -100) throw new ToolError('Enter a positive amount and a valid rate', 'INVALID_INPUT');
      const r = o.rate / 100;
      const balanceAt = (t: number) => {
        if (o.compounding === 'simple') return o.principal * (1 + r * t) + o.monthlyContribution * 12 * t;
        const n = Number(o.compounding);
        const growth = (1 + r / n) ** (n * t);
        // Monthly contributions grow at the equivalent monthly rate
        const monthly = (1 + r / n) ** (n / 12) - 1;
        const months = Math.round(t * 12);
        const contributions = monthly ? o.monthlyContribution * (((1 + monthly) ** months - 1) / monthly) : o.monthlyContribution * months;
        return o.principal * growth + contributions;
      };
      const rows: (string | number)[][] = [];
      const chartDeposits: number[] = [];
      const chartInterest: number[] = [];
      for (let y = 1; y <= Math.ceil(o.years); y++) {
        const t = Math.min(y, o.years);
        const balance = balanceAt(t);
        const deposited = o.principal + o.monthlyContribution * Math.round(t * 12);
        rows.push([y, money(deposited), money(balance - deposited), money(balance)]);
        chartDeposits.push(deposited);
        chartInterest.push(Math.max(0, balance - deposited));
      }
      const final = balanceAt(o.years);
      const deposited = o.principal + o.monthlyContribution * Math.round(o.years * 12);
      const apy = o.compounding === 'simple' ? null : (1 + r / Number(o.compounding)) ** Number(o.compounding) - 1;
      const real = o.inflation ? final / (1 + o.inflation / 100) ** o.years : null;
      const n = o.compounding === 'simple' ? 0 : Number(o.compounding);
      return {
        result: `Final balance: ${money(final)}`,
        steps: [
          o.compounding === 'simple'
            ? `Simple interest: A = P × (1 + r × t) = ${money(o.principal)} × (1 + ${fmt4(r)} × ${o.years}) = ${money(o.principal * (1 + r * o.years))}`
            : `Compound interest: A = P × (1 + r/n)^(n × t) = ${money(o.principal)} × (1 + ${fmt4(r)}/${n})^(${n} × ${o.years}) = ${money(o.principal * (1 + r / n) ** (n * o.years))}`,
          ...(o.monthlyContribution ? [`Plus ${money(o.monthlyContribution)} added every month for ${Math.round(o.years * 12)} months, each growing from the month it is added`] : []),
          `Final balance ${money(final)} − deposits ${money(deposited)} = interest ${money(final - deposited)}`,
        ],
        chart: { type: 'bar', labels: rows.map((r) => `Y${r[0]}`), series: [{ name: 'Deposits', values: chartDeposits }, { name: 'Interest', values: chartInterest }], stacked: true, format: 'money' },
        stats: {
          'Final balance': money(final),
          'Total deposits': money(deposited),
          'Total interest': money(final - deposited),
          ...(apy !== null ? { 'Effective annual rate (APY)': pct(apy * 100) } : {}),
          ...(r > 0 && o.compounding !== 'simple' ? { 'Money doubles in': `${(Math.log(2) / Math.log(1 + apy!)).toFixed(1)} years` } : {}),
          ...(real !== null ? { [`In today's money (${o.inflation}% inflation)`]: money(real) } : {}),
        },
        table: table(['Year', 'Deposits', 'Interest', 'Balance'], rows),
      };
    }
  ),

  'gpa-calculator': defineProcessor(
    z.object({ text: text('Enter your courses, one per line'), scale: z.enum(['4.0', '4.3']).optional().default('4.0'), weighted: bool(false) }),
    ({ text: s, scale, weighted }) => {
      const rows: (string | number)[][] = [];
      let points = 0, credits = 0, unweightedPoints = 0;
      s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
        const parts = line.split(/\s*[,\t;]\s*|\s+/).filter(Boolean);
        if (parts.length < 2) throw new ToolError(`Line ${i + 1}: use "Course, Grade, Credits" (e.g. Math, A-, 3)`, 'INVALID_LINE');
        const credit = Number(parts[parts.length - 1]);
        let gradeText = parts[parts.length - 2].toUpperCase().replace(/%$/, '');
        const course = parts.slice(0, -2).join(' ') || `Course ${i + 1}`;
        // Percentages (e.g. 91) are turned into letter grades first
        if (/^\d+(\.\d+)?$/.test(gradeText) && Number(gradeText) > 4.3 && Number(gradeText) <= 100) gradeText = percentToLetter(Number(gradeText));
        let grade = gradeText in GRADE_POINTS ? GRADE_POINTS[gradeText] : Number(gradeText);
        if (scale === '4.3' && gradeText === 'A+') grade = 4.3;
        if (!Number.isFinite(credit) || credit <= 0) throw new ToolError(`Line ${i + 1}: credits must be a positive number`, 'INVALID_LINE');
        if (!Number.isFinite(grade) || grade < 0 || grade > 4.3) throw new ToolError(`Line ${i + 1}: "${parts[parts.length - 2]}" is not a grade (use A-F, 0-4 or a percentage)`, 'INVALID_LINE');
        // Weighted GPA: honors +0.5, AP / IB +1.0 (not for failing grades)
        const bonus = weighted && grade > 0 ? (/\b(AP|IB)\b/i.test(course) ? 1 : /\b(honors|honours|hon)\b/i.test(course) ? 0.5 : 0) : 0;
        points += (grade + bonus) * credit;
        unweightedPoints += grade * credit;
        credits += credit;
        rows.push([course, gradeText, (grade + bonus).toFixed(1) + (bonus ? ` (+${bonus})` : ''), credit]);
      });
      const gpa = points / credits;
      return {
        result: `GPA: ${gpa.toFixed(2)}`,
        steps: [`Multiply each grade's points by its credits and add them up: ${points.toFixed(1)} grade points`, `Divide by the total credits: ${points.toFixed(1)} ÷ ${credits} = ${gpa.toFixed(2)}`],
        stats: {
          GPA: gpa.toFixed(2),
          ...(weighted ? { 'Unweighted GPA': (unweightedPoints / credits).toFixed(2) } : {}),
          'Total credits': credits,
          'Grade points': points.toFixed(1),
        },
        table: table(['Course', 'Grade', 'Points', 'Credits'], rows),
      };
    }
  ),

  'what-is-my-browser': defineProcessor(z.object({}), async () => {
    if (typeof window === 'undefined') throw new ToolError('This tool runs in your browser', 'BROWSER_ONLY');
    const ua = navigator.userAgent;
    const info = parseUserAgent(ua);
    // Chromium freezes the OS version in the user agent; client hints give the real one
    let os = info.os;
    let cpu = '';
    const uaData = (navigator as any).userAgentData;
    if (uaData?.getHighEntropyValues) {
      try {
        const hints = await uaData.getHighEntropyValues(['platformVersion', 'architecture', 'bitness']);
        const major = Number(String(hints.platformVersion ?? '').split('.')[0]);
        if (uaData.platform === 'macOS' && major >= 11) os = `macOS ${String(hints.platformVersion).split('.').slice(0, 2).join('.')}`;
        else if (uaData.platform === 'Windows' && major) os = major >= 13 ? 'Windows 11' : 'Windows 10';
        cpu = [hints.architecture, hints.bitness && `${hints.bitness}-bit`].filter(Boolean).join(', ');
      } catch {
        // hints not available
      }
    }
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; downlink?: number; saveData?: boolean }; globalPrivacyControl?: boolean };
    let gpu = '—';
    try {
      const gl = document.createElement('canvas').getContext('webgl');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      if (gl && ext) gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
    } catch {
      // WebGL unavailable
    }
    let storage = 'Yes';
    try {
      localStorage.setItem('__t', '1');
      localStorage.removeItem('__t');
    } catch {
      storage = 'Blocked';
    }
    const rows: [string, string][] = [
      ['Browser', info.browser],
      ['Rendering engine', info.engine],
      ['Operating system', os],
      ['Device type', info.device],
      ['Screen resolution', `${screen.width} × ${screen.height}`],
      ['Window size', `${window.innerWidth} × ${window.innerHeight}`],
      ['Pixel ratio', `${window.devicePixelRatio}${window.devicePixelRatio > 1 ? ' (high-density screen)' : ''}`],
      ['Colour depth', `${screen.colorDepth}-bit`],
      ['CPU cores', `${navigator.hardwareConcurrency || '—'}${cpu ? ` (${cpu})` : ''}`],
      ['Memory', nav.deviceMemory ? `≈ ${nav.deviceMemory} GB (rounded by the browser)` : 'Not shared by this browser'],
      ['Graphics (GPU)', gpu],
      ['Connection (estimated)', nav.connection?.effectiveType ? `${nav.connection.effectiveType.toUpperCase()}${nav.connection.downlink ? `, ≈ ${nav.connection.downlink} Mbit/s` : ''}${nav.connection.saveData ? ', data saver on' : ''}` : 'Not shared by this browser'],
      ['Online', navigator.onLine ? 'Yes' : 'No'],
      ['Language', navigator.languages?.join(', ') || navigator.language],
      ['Time zone', Intl.DateTimeFormat().resolvedOptions().timeZone],
      ['Cookies enabled', navigator.cookieEnabled ? 'Yes' : 'No'],
      ['Local storage', storage],
      ['Touch screen', navigator.maxTouchPoints > 0 ? `Yes (${navigator.maxTouchPoints} points)` : 'No'],
      ['Colour scheme', matchMedia('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light'],
      ['Reduced motion', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Yes' : 'No'],
      ['Global Privacy Control', nav.globalPrivacyControl ? 'On' : 'Off'],
      ['User agent', ua],
    ];
    return {
      result: rows.map(([k, v]) => `${k}: ${v}`).join('\n'),
      stats: { Browser: info.browser, 'Operating system': os, Screen: `${screen.width} × ${screen.height}` },
      table: table(['Property', 'Value'], rows),
    };
  }),

  'test-credit-card-generator': defineProcessor(
    z.object({
      mode: z.enum(['gateway', 'random']).optional().default('gateway'),
      brand: z.enum(Object.keys(TEST_BRANDS) as [string, ...string[]]).optional().default('visa'),
      count: z.coerce.number().int().min(1).max(100).optional().default(5),
      format: z.enum(['table', 'plain', 'json', 'csv']).optional().default('table'),
    }),
    (o) => {
      if (o.mode === 'gateway') {
        return {
          result: GATEWAY_TEST_CARDS.map(([b, n, use]) => `${n}\t${b}\t${use}`).join('\n'),
          table: table(['Card number', 'Network', 'Use'], GATEWAY_TEST_CARDS.map(([b, n, use]) => [n, b, use])),
          stats: { Cards: GATEWAY_TEST_CARDS.length, 'Expiry and CVC': 'Any future date, any 3 digits (4 for Amex)' },
          note: 'These numbers only work in test (sandbox) mode. Other providers (PayPal, Braintree, Adyen, Razorpay) publish their own test cards - check their documentation.',
        };
      }
      const cards = Array.from({ length: o.count }, () => randomTestCard(o.brand));
      const brandName = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', discover: 'Discover', jcb: 'JCB', diners: 'Diners Club', unionpay: 'UnionPay', rupay: 'RuPay' }[o.brand]!;
      const result =
        o.format === 'json'
          ? JSON.stringify(cards.map((c) => ({ brand: brandName, ...c })), null, 2)
          : o.format === 'csv'
            ? ['brand,number,expiry,cvv', ...cards.map((c) => `${brandName},${c.number},${c.expiry},${c.cvv}`)].join('\n')
            : o.format === 'plain'
              ? cards.map((c) => c.number).join('\n')
              : cards.map((c) => `${groupCard(c.number, brandName)}\t${c.expiry}\t${c.cvv}`).join('\n');
      return {
        result,
        extension: o.format === 'json' ? 'json' : o.format === 'csv' ? 'csv' : 'txt',
        table: table(['Card number', 'Expiry', 'CVV'], cards.map((c) => [groupCard(c.number, brandName), c.expiry, c.cvv])),
        stats: { Network: brandName, Generated: cards.length, 'Pass Luhn check': 'Yes' },
        note: 'For testing form validation only. These are random numbers that pass the Luhn checksum; they are not real cards and cannot be used to pay. To test payments, use your provider\'s official test cards.',
      };
    }
  ),

  'credit-card-validator': defineProcessor(z.object({ text: text('Enter a card number') }), ({ text: s }) => {
    const rows = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const digits = line.replace(/[\s-]/g, '');
      const masked = digits.length > 4 ? `•••• ${digits.slice(-4)}` : digits;
      if (!/^\d{8,19}$/.test(digits)) return [line.length > 30 ? `${line.slice(0, 30)}…` : masked, '—', 'Invalid', 'Must be 8-19 digits', '—'];
      const brand = CARD_BRANDS.find(([, re]) => re.test(digits));
      const luhnOk = luhn(digits);
      const lengthOk = !brand || brand[2].includes(digits.length);
      const reason = !luhnOk ? 'Checksum (Luhn) failed - likely a typo' : !lengthOk ? `Wrong length for ${brand![0]} (${brand![2].join(' or ')} digits)` : 'Checksum passed';
      const cvv = brand?.[0] === 'American Express' ? '4 digits (front of card)' : brand ? '3 digits (back of card)' : '—';
      return [masked, brand?.[0] ?? 'Unknown', luhnOk && lengthOk ? 'Valid' : 'Invalid', reason, cvv];
    });
    const first = s.split(/\r?\n/)[0].replace(/[\s-]/g, '');
    const brand = CARD_BRANDS.find(([, re]) => re.test(first))?.[0];
    return {
      result: rows.map((r) => r.join('\t')).join('\n'),
      stats: {
        Valid: rows.filter((r) => r[2] === 'Valid').length,
        Invalid: rows.filter((r) => r[2] === 'Invalid').length,
        ...(rows.length === 1 && /^\d{8,19}$/.test(first) ? { 'Printed as': groupCard(first.replace(/\d(?=\d{4})/g, '•'), brand) } : {}),
      },
      table: table(['Card', 'Network', 'Result', 'Details', 'Security code'], rows),
    };
  }),

  'youtube-thumbnail-downloader': defineProcessor(z.object({ text: text('Paste a YouTube video URL') }), ({ text: s }) => {
    const id = youtubeId(s);
    if (!id) throw new ToolError('That does not look like a YouTube video link - paste a youtube.com/watch, youtu.be or Shorts link', 'INVALID_URL');
    const sizes: [string, string][] = [
      ['maxresdefault', 'Max resolution (1280×720)'],
      ['sddefault', 'Standard (640×480)'],
      ['hqdefault', 'High quality (480×360)'],
      ['mqdefault', 'Medium (320×180)'],
    ];
    // YouTube serves a 120x90 placeholder for sizes a video doesn't have; minWidth hides those
    const images = sizes.map(([file, label]) => ({ url: `https://img.youtube.com/vi/${id}/${file}.jpg`, label, minWidth: 121 }));
    return {
      result: images.map((i) => i.url).join('\n'),
      images,
      stats: { 'Video ID': id, 'Watch link': `https://www.youtube.com/watch?v=${id}`, 'Short link': `https://youtu.be/${id}` },
    };
  }),

  'small-text-generator': defineProcessor(
    z.object({ text: text().max(5000), style: z.enum(['superscript', 'subscript', 'small-caps']).optional().default('superscript') }),
    (o) => {
      const rows = SMALL_STYLES.map(([key, label]) => [label, smallText(o.text, key).text]);
      const chosen = smallText(o.text, o.style as SmallStyle);
      return {
        result: chosen.text,
        table: table(['Style', 'Text'], rows),
        ...(chosen.kept
          ? { note: `${chosen.kept} character${chosen.kept === 1 ? ' has' : 's have'} no small version in Unicode and ${chosen.kept === 1 ? 'was' : 'were'} kept as normal size.${o.style === 'subscript' ? ' Subscript exists for only 17 letters - superscript or small capitals cover more.' : ''}` }
          : {}),
      };
    }
  ),

  'fake-name-generator': defineProcessor(
    z.object({
      country: z.enum(Object.keys(LOCALES) as [Country, ...Country[]]).optional().default('us'),
      gender: z.enum(['any', 'female', 'male']).optional().default('any'),
      count: z.coerce.number().int().min(1, 'Generate at least 1').max(100, 'Up to 100 at a time').optional().default(1),
      minAge: z.coerce.number().int().min(18).max(99).optional().default(18),
      maxAge: z.coerce.number().int().min(18).max(99).optional().default(65),
      output: z.enum(['text', 'json', 'csv']).optional().default('text'),
    }),
    (o) => {
      if (o.minAge > o.maxAge) throw new ToolError('The minimum age must not be higher than the maximum age', 'AGE_RANGE');
      const people = Array.from({ length: o.count }, () => makeIdentity(o.country, o.gender, [o.minAge, o.maxAge], randomInt));
      const result =
        o.output === 'json'
          ? JSON.stringify(o.count === 1 ? people[0] : people, null, 2)
          : o.output === 'csv'
            ? identitiesToCsv(people)
            : people.map((p) => IDENTITY_FIELDS.map(([k, label]) => `${label}: ${p[k]}`).join('\n')).join('\n\n');
      return {
        result,
        extension: o.output === 'text' ? 'txt' : o.output,
        // One person reads best as a table; for a list, the text/JSON/CSV output itself is the useful part
        ...(o.count === 1
          ? { table: table(['Field', 'Value'], IDENTITY_FIELDS.map(([k, label]) => [label, String(people[0][k])])) }
          : {
              stats: {
                People: o.count,
                Country: LOCALES[o.country].name,
                'Average age': Math.round(people.reduce((sum, p) => sum + p.age, 0) / o.count),
                Women: people.filter((p) => p.gender === 'Female').length,
                Men: people.filter((p) => p.gender === 'Male').length,
              },
            }),
        note: 'These people are made up. Emails use the reserved example.com domains. Use them only for testing and design - never to sign up for real services or to pretend to be someone.',
      };
    }
  ),
};
